/**
 * Layer 3 Spec — Context + Memo Bailout, Suspense/use() Ping-Retry, Activity & Error Boundary Verification
 *
 * Imports shared modules directly from:
 *   - ../core/lanes.ts
 *   - ../core/flags.ts
 *   - ../core/work-tags.ts
 *   - ../core/fiber.ts
 *   - ../concurrent/context.ts
 *   - ../concurrent/suspense.ts
 *   - ../concurrent/error-boundary.ts
 *
 * Verifies:
 *   - Context propagation pierces React.memo bailout: Memo-wrapped Consumer NEVER commits stale context
 *   - Context value stack is always balanced (empty outside active render)
 *   - Suspense ping/retry never loses a resolved resource & preserves suspendedLanes <= pendingLanes
 *   - Activity (Offscreen) preserves state while hidden, detaches effects while hidden, and applies
 *     all deferred updates upon reveal
 *   - Error Boundary ShouldCapture -> DidCapture exclusivity, stack unwinding completeness, and
 *     WIP CaptureUpdate isolation when a render aborts before commit
 */

import {
  bubbleProperties,
  checkChildLanesSoundness,
  createDoubleBufferedTree,
  createFiber,
  type DoubleBufferedTree,
  prepareWorkInProgressTree,
  swapCurrentAndWip,
} from "../core/fiber.ts";
import { DidCapture, NoFlags, ShouldCapture } from "../core/flags.ts";
import {
  createRootLaneState,
  includesSomeLane,
  isSubsetOfLanes,
  markRootFinished,
  markRootUpdated,
  NoLanes,
  RetryLane1,
  type RootLaneState,
  SyncLane,
  TransitionLane1,
} from "../core/lanes.ts";
import {
  ContextConsumer,
  ContextProvider,
  HostRoot,
  MemoComponent,
} from "../core/work-tags.ts";
import {
  type ContextState,
  createContextState,
  popProvider,
  propagateContextChange,
  pushProvider,
} from "../concurrent/context.ts";
import {
  abortThrownWipRender,
  createErrorBoundaryState,
  type ErrorBoundaryState,
  renderAndCommitErrorFallback,
  resetErrorBoundary,
  throwInRender,
  unwindErrorBoundary,
} from "../concurrent/error-boundary.ts";
import {
  type ActivityBoundaryState,
  attemptSuspenseRender,
  createActivityBoundary,
  createSuspenseBoundary,
  resolveWakeableAndPing,
  setActivityMode,
  type SuspenseBoundaryState,
  updateActivityState,
} from "../concurrent/suspense.ts";

// 4-node Context tree: 0:HostRoot -> 1:ContextProvider -> 2:MemoComponent -> 3:ContextConsumer
let ctxTree: DoubleBufferedTree = createDoubleBufferedTree([
  createFiber(0, HostRoot, -1, [1], 0),
  createFiber(1, ContextProvider, 0, [2], 0),
  createFiber(2, MemoComponent, 1, [3], 0),
  createFiber(3, ContextConsumer, 2, [], 0),
]);
let ctx: ContextState = createContextState(0);
let providerValue: number = 0;
let ctxRendering: boolean = false;

// Suspense + Root lane state
let suspenseRoot: RootLaneState = createRootLaneState();
let suspense: SuspenseBoundaryState = createSuspenseBoundary(true);

// Activity (Offscreen) state + oracle
let activity: ActivityBoundaryState = createActivityBoundary(0);
let expectedActivityTotal: number = 0;

// Error Boundary state
let eb: ErrorBoundaryState = createErrorBoundaryState(true);

// --- Context + Memo Actions ---

export function updateContextProvider(): void {
  if (providerValue >= 2 || ctxRendering) {
    return;
  }
  providerValue += 1;
  prepareWorkInProgressTree(ctxTree);
  ctxRendering = true;
  pushProvider(ctx, providerValue);
  ctxTree.wip[1].memoizedValue = providerValue;
  // Provider value changed -> propagate through MemoComponent (2) to ContextConsumer (3)
  propagateContextChange(ctxTree, 1, [3], SyncLane);
}

export function finishContextRender(): void {
  if (!ctxRendering) {
    return;
  }
  // MemoComponent (2) checks childLanes: even though Memo props didn't change, childLanes has SyncLane!
  const memoFiber = ctxTree.wip[2];
  if (includesSomeLane(memoFiber.childLanes, SyncLane)) {
    const consumer = ctxTree.wip[3];
    if (includesSomeLane(consumer.lanes, SyncLane)) {
      consumer.memoizedValue = ctx.currentValue;
      consumer.lanes = NoLanes;
    }
  }
  popProvider(ctx);
  for (let i = ctxTree.wip.length - 1; i >= 0; i--) {
    bubbleProperties(ctxTree.wip, i);
  }
  swapCurrentAndWip(ctxTree);
  ctxRendering = false;
}

// --- Suspense Actions ---

export function startSuspendedTransition(): void {
  if (!suspense.resourceReady) {
    return;
  }
  suspense.resourceReady = false;
  markRootUpdated(suspenseRoot, TransitionLane1);
  attemptSuspenseRender(suspense, suspenseRoot, TransitionLane1);
}

export function startBlockingSuspend(): void {
  if (!suspense.resourceReady) {
    return;
  }
  suspense.resourceReady = false;
  markRootUpdated(suspenseRoot, SyncLane);
  attemptSuspenseRender(suspense, suspenseRoot, SyncLane);
}

export function resolveResource(): void {
  if (suspense.resourceReady) {
    return;
  }
  resolveWakeableAndPing(suspense, suspenseRoot);
}

export function retrySuspenseRender(): void {
  if (suspenseRoot.pendingLanes === NoLanes) {
    return;
  }
  const ok = attemptSuspenseRender(suspense, suspenseRoot, suspenseRoot.pendingLanes);
  if (ok) {
    markRootFinished(suspenseRoot, NoLanes);
  }
}

// --- Activity Actions ---

export function hideActivity(): void {
  setActivityMode(activity, "hidden");
}

export function showActivity(): void {
  setActivityMode(activity, "visible");
}

export function incrementActivity(): void {
  if (expectedActivityTotal >= 2) {
    return;
  }
  updateActivityState(activity, 1);
  expectedActivityTotal += 1;
}

// --- Error Boundary Actions ---

export function childThrowsError(): void {
  if (eb.unwinding || eb.committedHasError) {
    return;
  }
  throwInRender(eb, SyncLane, 2);
}

export function unwindBoundary(): void {
  unwindErrorBoundary(eb);
}

export function commitErrorFallback(): void {
  renderAndCommitErrorFallback(eb, SyncLane);
}

export function abortThrownRender(): void {
  if (!eb.unwinding && (eb.flags & DidCapture) === NoFlags) {
    return;
  }
  abortThrownWipRender(eb);
}

export function recoverBoundary(): void {
  resetErrorBoundary(eb);
}

// --- Invariants ---

/**
 * Memo-wrapped ContextConsumer NEVER commits stale context once render finishes.
 */
export function contextPiercesMemoBailout(): boolean {
  if (!ctxRendering) {
    return (
      ctxTree.current[3].memoizedValue === providerValue &&
      ctx.valueStack.length === 0
    );
  }
  return checkChildLanesSoundness(ctxTree.wip);
}

export function contextTreeChildLanesSound(): boolean {
  return checkChildLanesSoundness(ctxTree.current);
}

/**
 * Suspense invariants:
 * - suspendedLanes is always a subset of pendingLanes
 * - pingedLanes is always a subset of suspendedLanes
 * - If resource is resolved and boundary status is resolved, primary content is visible
 */
export function suspenseLanesAndVisibilitySound(): boolean {
  const lanesOk =
    isSubsetOfLanes(suspenseRoot.pendingLanes, suspenseRoot.suspendedLanes) &&
    isSubsetOfLanes(suspenseRoot.suspendedLanes, suspenseRoot.pingedLanes);
  if (!lanesOk) {
    return false;
  }
  if (suspense.status === "resolved") {
    return suspense.committedContentVisible && suspense.resourceReady;
  }
  if (suspense.status === "fallback") {
    return !suspense.committedContentVisible;
  }
  // status === "suspended": keeps previous visible content instead of tearing to fallback
  return suspense.committedContentVisible;
}

/**
 * Activity (Offscreen) invariants:
 * - Hidden mode NEVER runs active effects, visible mode ALWAYS has effects active
 * - Total state (preservedState + deferredUpdates) ALWAYS conserves every update
 * - Visible mode has zero deferred updates remaining
 */
export function activityStateAndEffectSoundness(): boolean {
  if (activity.preservedState + activity.deferredUpdates !== expectedActivityTotal) {
    return false;
  }
  if (activity.mode === "hidden") {
    return !activity.effectsActive;
  }
  return activity.effectsActive && activity.deferredUpdates === 0;
}

/**
 * Error Boundary invariants:
 * - ShouldCapture and DidCapture are NEVER simultaneously set
 * - Outside active unwinding, stackDepth is ALWAYS 0 (no leaked context frames!)
 * - Aborting a thrown render NEVER corrupts committedHasError or leaks CaptureUpdate to currentQueue
 */
export function errorBoundaryUnwindSoundness(): boolean {
  const bothCapture =
    (eb.flags & ShouldCapture) !== NoFlags && (eb.flags & DidCapture) !== NoFlags;
  if (bothCapture) {
    return false;
  }
  if (!eb.unwinding && eb.stackDepth !== 0) {
    return false;
  }
  if (!eb.committedHasError && eb.currentQueue.baseQueue.length > 0) {
    return false;
  }
  return !eb.rootFatalError;
}
