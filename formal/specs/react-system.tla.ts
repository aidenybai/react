/**
 * Top-Level Unified React System Composition Spec
 *
 * Composes shared modules across Layers 0–4 with ZERO redefinition:
 *   - Layer 0: ../core/lanes.ts, ../core/flags.ts, ../core/fiber.ts, ../core/scheduler.ts
 *   - Layer 1: ../state/hooks.ts
 *   - Layer 2: ../reconciler/work-loop.ts
 *   - Layer 3: ../concurrent/context.ts, ../concurrent/suspense.ts
 *
 * Verifies cross-subsystem invariants simultaneously:
 *   1. No lost updates across concurrent interruption + Context propagation + Suspense ping/retry
 *      + useSyncExternalStore tearing abort & sync retry + Commit
 *   2. Zero external store tearing (committed snapshot === live store at commit time)
 *   3. Committed Host DOM mirror ALWAYS equals committed current Fiber tree
 *   4. childLanes soundness & Root lane lattice invariants across all interleavings
 *   5. Effect ordering (passive flush before next commit, synced with committed version)
 *      & Scheduler min-heap validity
 */

import { checkChildLanesSoundness } from "../core/fiber.ts";
import { HookPassive } from "../core/flags.ts";
import {
  getNextLanes,
  isSubsetOfLanes,
  NoLanes,
  SyncLane,
  TransitionLane1,
} from "../core/lanes.ts";
import {
  createTask,
  heapPop,
  heapPush,
  isValidMinHeap,
  lanesToSchedulerPriority,
  NoPriority,
  type SchedulerTask,
} from "../core/scheduler.ts";
import {
  type ContextState,
  createContextState,
  popProvider,
  propagateContextChange,
  pushProvider,
} from "../concurrent/context.ts";
import {
  attemptSuspenseRender,
  createSuspenseBoundary,
  resolveWakeableAndPing,
  type SuspenseBoundaryState,
} from "../concurrent/suspense.ts";
import {
  checkStoreConsistencyBeforeCommit,
  createEffectSlot,
  createExternalStoreHook,
  type EffectHookSlot,
  type ExternalStoreHookState,
  renderSyncExternalStore,
  scheduleEffect,
} from "../state/hooks.ts";
import {
  commitWorkLoop,
  createStandardWorkLoop,
  ensureWorkStartedOrInterrupted,
  performUnitOfWorkStep,
  prepareFreshStack,
  scheduleUpdateOnFiber,
  type WorkLoopState,
} from "../reconciler/work-loop.ts";

// Shared Layer 2 work loop (HostRoot 0 -> Parent/Provider 1 -> Leaf/Consumer 2)
let wl: WorkLoopState = createStandardWorkLoop();

// Layer 0 Scheduler min-heap
let taskQueue: SchedulerTask[] = [];

// Layer 3 Context + Suspense (Suspense shares wl.root directly!)
let ctx: ContextState = createContextState(0);
let suspense: SuspenseBoundaryState = createSuspenseBoundary(true);

// Layer 1 External store + Passive effect slot
let liveStore: number = 0;
let storeHook: ExternalStoreHookState = createExternalStoreHook(0);
let passiveEffect: EffectHookSlot = createEffectSlot(HookPassive);
let passivePending: boolean = false;
let tornCommitDetected: boolean = false;

// Layer 4 Host DOM mirror (synced atomically on commit)
let hostDom: number[] = [0, 0, 0];

// Ground-truth oracle counters (bounded for tractable exhaustive exploration)
let expectedParent: number = 0;
let expectedLeaf: number = 0;
let totalDispatched: number = 0;
let suspendTriggered: boolean = false;

function scheduleRootTask(): void {
  const next = getNextLanes(wl.root, wl.renderPhase === "rendering" ? wl.wipLanes : NoLanes, false);
  if (next === NoLanes) {
    return;
  }
  const prio = lanesToSchedulerPriority(next);
  if (prio === NoPriority) {
    return;
  }
  for (let i = 0; i < taskQueue.length; i++) {
    if (taskQueue[i].priorityLevel === prio) {
      return;
    }
  }
  if (taskQueue.length < 2) {
    heapPush(taskQueue, createTask(prio, prio, 0));
  }
}

function flushPassiveNow(): void {
  if (!passivePending) {
    return;
  }
  // Destroy old passive effect, then create new effect matching committed Parent value
  passiveEffect.mountedVersion = 0;
  passiveEffect.mountedVersion = passiveEffect.pendingVersion;
  scheduleEffect(passiveEffect, passiveEffect.mountedVersion);
  passivePending = false;
}

// --- Cross-Subsystem Actions ---

export function dispatchTransitionWithContext(): void {
  if (totalDispatched >= 2) {
    return;
  }
  scheduleUpdateOnFiber(wl, 1, TransitionLane1, "add", 1);
  // Propagate context change from Provider (1) to Consumer (2)
  propagateContextChange(wl.tree, 1, [2], TransitionLane1);
  expectedParent += 1;
  totalDispatched += 1;
  scheduleRootTask();
}

export function dispatchSyncLeafUpdate(): void {
  if (totalDispatched >= 2) {
    return;
  }
  scheduleUpdateOnFiber(wl, 2, SyncLane, "add", 1);
  expectedLeaf += 1;
  totalDispatched += 1;
  scheduleRootTask();
}

export function mutateExternalStore(): void {
  if (liveStore < 1) {
    liveStore += 1;
  }
}

export function triggerSuspenseOnNextRender(): void {
  if (suspendTriggered || !suspense.resourceReady) {
    return;
  }
  suspense.resourceReady = false;
  suspendTriggered = true;
}

export function resolveSuspendedResource(): void {
  if (suspense.resourceReady) {
    return;
  }
  resolveWakeableAndPing(suspense, wl.root);
  scheduleRootTask();
}

export function beginOrPreemptRender(): void {
  const started = ensureWorkStartedOrInterrupted(wl);
  if (started) {
    renderSyncExternalStore(storeHook, liveStore, wl.wipLanes);
  }
}

export function stepRender(): void {
  if (wl.renderPhase !== "rendering") {
    return;
  }
  // Check Suspense boundary when rendering the subtree
  if (wl.wipCursor === 1 && !suspense.resourceReady) {
    const ok = attemptSuspenseRender(suspense, wl.root, wl.wipLanes);
    if (!ok) {
      // Render suspended: abort WIP without committing and wait for ping/retry
      wl.renderPhase = "idle";
      wl.wipLanes = NoLanes;
      wl.wipCursor = 0;
      wl.tree.wipActive = false;
      return;
    }
  }

  pushProvider(ctx, wl.tree.wip[1].memoizedValue);
  performUnitOfWorkStep(wl);
  popProvider(ctx);
}

export function commitSystem(): void {
  if (wl.renderPhase !== "readyToCommit") {
    return;
  }
  // Flush any prior passive effects before committing a new tree
  flushPassiveNow();

  // Pre-commit useSyncExternalStore consistency check (ReactFiberHooks.js:2006)
  const storeConsistent = checkStoreConsistencyBeforeCommit(storeHook, liveStore);
  if (!storeConsistent) {
    // Store mutated mid-render: abort concurrent commit and synchronously re-render!
    const retryLanes = wl.wipLanes | SyncLane;
    prepareFreshStack(wl, retryLanes);
    renderSyncExternalStore(storeHook, liveStore, SyncLane);
    while (wl.renderPhase === "rendering") {
      performUnitOfWorkStep(wl);
    }
    const syncOk = checkStoreConsistencyBeforeCommit(storeHook, liveStore);
    if (!syncOk) {
      tornCommitDetected = true;
    }
  }

  if (storeHook.committedSnapshot !== liveStore) {
    tornCommitDetected = true;
  }

  // Atomic commit: swap current <-> wip, sync Host DOM, schedule passive effect
  commitWorkLoop(wl);
  for (let i = 0; i < wl.tree.current.length; i++) {
    hostDom[i] = wl.tree.current[i].memoizedValue;
  }
  scheduleEffect(passiveEffect, wl.tree.current[1].memoizedValue);
  passivePending = true;

  if (taskQueue.length > 0) {
    heapPop(taskQueue);
  }
  scheduleRootTask();
}

export function flushPassive(): void {
  flushPassiveNow();
}

// --- Cross-Subsystem Invariants ---

/**
 * 1. Host DOM mirror ALWAYS equals committed current Fiber tree node-for-node.
 */
export function hostDomConsistentWithCommittedTree(): boolean {
  for (let i = 0; i < wl.tree.current.length; i++) {
    if (hostDom[i] !== wl.tree.current[i].memoizedValue) {
      return false;
    }
  }
  return true;
}

/**
 * 2. Zero tearing: useSyncExternalStore never commits a stale snapshot.
 */
export function noExternalStoreTearing(): boolean {
  return !tornCommitDetected && storeHook.committedSnapshot <= liveStore;
}

/**
 * 3. No lost updates across concurrent interruption, Suspense, Context, Store restart & Commit:
 *    Whenever the root has drained all pending work and is idle, committed Fiber tree & Host DOM
 *    MUST reflect every dispatched update.
 */
export function noLostUpdatesAcrossSubsystems(): boolean {
  if (wl.renderPhase === "idle" && wl.root.pendingLanes === NoLanes) {
    return (
      wl.tree.current[1].memoizedValue === expectedParent &&
      wl.tree.current[2].memoizedValue === expectedLeaf &&
      hostDom[1] === expectedParent &&
      hostDom[2] === expectedLeaf
    );
  }
  return true;
}

/**
 * 4. childLanes soundness, root lane lattice inclusion, and context stack balance.
 */
export function childLanesAndRootLanesCoherent(): boolean {
  const rootFiber = wl.tree.current[0];
  const treeLanes = rootFiber.lanes | rootFiber.childLanes;
  return (
    checkChildLanesSoundness(wl.tree.current) &&
    isSubsetOfLanes(wl.root.pendingLanes, treeLanes) &&
    isSubsetOfLanes(wl.root.pendingLanes, wl.root.suspendedLanes) &&
    isSubsetOfLanes(wl.root.suspendedLanes, wl.root.pingedLanes) &&
    ctx.valueStack.length === 0
  );
}

/**
 * 5. Effect synchronization & Scheduler min-heap soundness.
 */
export function effectsAndSchedulerCoherent(): boolean {
  if (!isValidMinHeap(taskQueue)) {
    return false;
  }
  if (!passivePending && wl.renderPhase === "idle") {
    return passiveEffect.mountedVersion === wl.tree.current[1].memoizedValue;
  }
  return true;
}
