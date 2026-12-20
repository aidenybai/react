/**
 * Layer 1 — Shared React Hooks Primitives
 *
 * Imports Layer 0 & Layer 1:
 *   - ../core/lanes.ts
 *   - ../core/flags.ts
 *   - ./update-queue.ts
 *
 * Single source of truth mirrored from:
 *   packages/react-reconciler/src/ReactFiberHooks.js
 *
 * Models:
 *   - useState / useReducer with eager bailout (dispatchSetStateInternal:3743–3819)
 *   - Effect hook descriptors (Insertion / Layout / Passive) & cleanup pairing
 *   - useTransition / useDeferredValue lane spawning & staleness
 *   - useSyncExternalStore snapshot + StoreConsistency tearing check (1843–2015)
 */

import {
  type HookFlags,
  HookHasEffect,
  HookInsertion,
  HookLayout,
  HookNoFlags,
  HookPassive,
} from "../core/flags.ts";
import {
  includesBlockingLane,
  type Lane,
  type Lanes,
  NoLane,
  NoLanes,
} from "../core/lanes.ts";
import {
  applyUpdateOp,
  createUpdateQueue,
  enqueueClassUpdate,
  processUpdateQueue,
  type QueueUpdate,
  type UpdateOp,
  type UpdateQueueState,
  UpdateState,
} from "./update-queue.ts";

export interface ReducerHookState {
  queue: UpdateQueueState;
  lastRenderedState: number;
  eagerBailoutCount: number;
}

export function createReducerHook(initialState: number = 0): ReducerHookState {
  return {
    queue: createUpdateQueue(initialState),
    lastRenderedState: initialState,
    eagerBailoutCount: 0,
  };
}

/**
 * Mirrors dispatchSetStateInternal (ReactFiberHooks.js:3743–3819).
 * Returns `true` if a render must be scheduled, or `false` if eager bailout succeeded.
 * Eager bailout is ONLY legal when BOTH fiber.lanes and alternate.lanes are NoLanes.
 */
export function dispatchSetState(
  hook: ReducerHookState,
  fiberLanes: Lanes,
  alternateLanes: Lanes,
  op: UpdateOp,
  value: number,
  lane: Lane,
): boolean {
  const update: QueueUpdate = {
    lane,
    tag: UpdateState,
    op,
    value,
    hasCallback: false,
  };

  if (fiberLanes === NoLanes && alternateLanes === NoLanes) {
    const eagerState = applyUpdateOp(hook.lastRenderedState, op, value);
    if (eagerState === hook.lastRenderedState) {
      // Fast-path bailout: still record update on queue in case of later rebase
      enqueueClassUpdate(hook.queue, update);
      hook.eagerBailoutCount += 1;
      return false;
    }
  }

  enqueueClassUpdate(hook.queue, update);
  return true;
}

export function updateReducerHook(
  hook: ReducerHookState,
  renderLanes: Lanes,
): { state: number; remainingLanes: Lanes } {
  const result = processUpdateQueue(hook.queue, renderLanes);
  hook.lastRenderedState = result.memoizedState;
  return {
    state: result.memoizedState,
    remainingLanes: result.remainingLanes,
  };
}

// --- Effect Hooks (useInsertionEffect, useLayoutEffect, useEffect) ---

export interface EffectHookSlot {
  tag: HookFlags;
  mountedVersion: number; // 0 = not mounted / destroyed, >0 = active version
  pendingVersion: number; // desired version from latest render
}

export function createEffectSlot(phaseTag: HookFlags): EffectHookSlot {
  return {
    tag: phaseTag,
    mountedVersion: 0,
    pendingVersion: 0,
  };
}

export function scheduleEffect(slot: EffectHookSlot, nextVersion: number): void {
  slot.pendingVersion = nextVersion;
  if (nextVersion !== slot.mountedVersion) {
    slot.tag = slot.tag | HookHasEffect;
  } else {
    slot.tag = slot.tag & ~HookHasEffect;
  }
}

export function isInsertionEffect(slot: EffectHookSlot): boolean {
  return (slot.tag & HookInsertion) !== HookNoFlags;
}

export function isLayoutEffect(slot: EffectHookSlot): boolean {
  return (slot.tag & HookLayout) !== HookNoFlags;
}

export function isPassiveEffect(slot: EffectHookSlot): boolean {
  return (slot.tag & HookPassive) !== HookNoFlags;
}

export function hasPendingEffect(slot: EffectHookSlot): boolean {
  return (slot.tag & HookHasEffect) !== HookNoFlags;
}

// --- useTransition & useDeferredValue ---

export interface DeferredState {
  urgentValue: number;
  deferredValue: number;
  isPending: boolean;
  deferredLane: Lane;
}

export function createDeferredState(initialValue: number = 0): DeferredState {
  return {
    urgentValue: initialValue,
    deferredValue: initialValue,
    isPending: false,
    deferredLane: NoLane,
  };
}

/**
 * Mirrors updateDeferredValueImpl (ReactFiberHooks.js:3183):
 * During an urgent render, keeps the previous deferredValue and spawns a deferred lane.
 * During a non-urgent render covering deferredLane, catches up to urgentValue.
 */
export function renderDeferredValue(
  state: DeferredState,
  nextUrgent: number,
  renderLanes: Lanes,
  spawnLane: Lane,
): number {
  state.urgentValue = nextUrgent;
  if (state.deferredValue === nextUrgent) {
    state.isPending = false;
    state.deferredLane = NoLane;
    return state.deferredValue;
  }
  if (includesBlockingLane(renderLanes)) {
    // Urgent render: keep stale deferred value and spawn background transition/deferred work
    state.isPending = true;
    state.deferredLane = spawnLane;
    return state.deferredValue;
  }
  // Background render catches up
  state.deferredValue = nextUrgent;
  state.isPending = false;
  state.deferredLane = NoLane;
  return state.deferredValue;
}

// --- useSyncExternalStore (ReactFiberHooks.js:1843–2015) ---

export interface ExternalStoreHookState {
  renderedSnapshot: number;
  committedSnapshot: number;
  consistencyCheckScheduled: boolean;
}

export function createExternalStoreHook(initialSnapshot: number = 0): ExternalStoreHookState {
  return {
    renderedSnapshot: initialSnapshot,
    committedSnapshot: initialSnapshot,
    consistencyCheckScheduled: false,
  };
}

/**
 * Mirrors updateSyncExternalStore: reads store snapshot during render.
 * For non-blocking (concurrent) renders, schedules a pre-commit StoreConsistency check.
 */
export function renderSyncExternalStore(
  hook: ExternalStoreHookState,
  liveStoreValue: number,
  renderLanes: Lanes,
): number {
  hook.renderedSnapshot = liveStoreValue;
  if (!includesBlockingLane(renderLanes)) {
    hook.consistencyCheckScheduled = true;
  } else {
    hook.consistencyCheckScheduled = false;
  }
  return liveStoreValue;
}

/**
 * Mirrors checkIfSnapshotChanged before commit:
 * Returns true if the external store mutated between render and commit (tearing detected),
 * requiring React to abort the concurrent commit and re-render synchronously.
 */
export function checkStoreConsistencyBeforeCommit(
  hook: ExternalStoreHookState,
  liveStoreValue: number,
): boolean {
  if (hook.renderedSnapshot !== liveStoreValue) {
    return false; // inconsistent -> must restart sync render!
  }
  hook.committedSnapshot = hook.renderedSnapshot;
  hook.consistencyCheckScheduled = false;
  return true;
}
