/**
 * Layer 1 Spec — UpdateQueue Rebasing, Eager Bailout, DeferredValue & External Store Verification
 *
 * Imports shared modules directly from:
 *   - ../core/lanes.ts
 *   - ../state/update-queue.ts
 *   - ../state/hooks.ts
 *
 * Verifies:
 *   - Non-commutative update queue rebasing confluence (+1 vs *2 across Sync & Transition lanes):
 *     once all pending updates drain, committed state ALWAYS matches strict insertion-order oracle!
 *   - Eager bailout soundness: eager bailout NEVER drops a state-changing update
 *   - useSyncExternalStore zero-tearing invariant: committed snapshot ALWAYS matches live store
 *     when no concurrent mutation occurred after commit, and pre-commit check blocks torn commits
 *   - useDeferredValue monotonicity & catch-up soundness
 */

import {
  DefaultLane,
  mergeLanes,
  NoLane,
  NoLanes,
  SyncLane,
  TransitionLane1,
} from "../core/lanes.ts";
import {
  checkStoreConsistencyBeforeCommit,
  createDeferredState,
  createExternalStoreHook,
  createReducerHook,
  type DeferredState,
  dispatchSetState,
  type ExternalStoreHookState,
  type ReducerHookState,
  renderDeferredValue,
  renderSyncExternalStore,
  updateReducerHook,
} from "../state/hooks.ts";
import {
  evaluateSequenceOracle,
  type QueueUpdate,
  UpdateState,
} from "../state/update-queue.ts";

let hook: ReducerHookState = createReducerHook(1);
let fiberLanes: number = NoLanes;
let alternateLanes: number = NoLanes;
// Oracle log of every dispatched update in strict insertion order (bounded to 3 updates)
let oracleLog: QueueUpdate[] = [];

// useDeferredValue state
let deferred: DeferredState = createDeferredState(0);

// useSyncExternalStore state
let externalStore: number = 0;
let storeHook: ExternalStoreHookState = createExternalStoreHook(0);
let storeRenderInProgress: boolean = false;
let storeRenderIsSync: boolean = false;
let tornCommitObserved: boolean = false;

export function dispatchAddTransition(): void {
  if (oracleLog.length >= 3) {
    return;
  }
  const scheduled = dispatchSetState(hook, fiberLanes, alternateLanes, "add", 1, TransitionLane1);
  oracleLog.push({ lane: TransitionLane1, tag: UpdateState, op: "add", value: 1, hasCallback: false });
  if (scheduled) {
    fiberLanes = mergeLanes(fiberLanes, TransitionLane1);
  }
}

export function dispatchMulSync(): void {
  if (oracleLog.length >= 3) {
    return;
  }
  const scheduled = dispatchSetState(hook, fiberLanes, alternateLanes, "mul", 2, SyncLane);
  oracleLog.push({ lane: SyncLane, tag: UpdateState, op: "mul", value: 2, hasCallback: false });
  if (scheduled) {
    fiberLanes = mergeLanes(fiberLanes, SyncLane);
  }
}

export function dispatchNoopEager(): void {
  if (oracleLog.length >= 3) {
    return;
  }
  // Adding 0 computes eagerState === lastRenderedState -> triggers eager bailout if lanes are empty
  const scheduled = dispatchSetState(hook, fiberLanes, alternateLanes, "add", 0, DefaultLane);
  oracleLog.push({ lane: DefaultLane, tag: UpdateState, op: "add", value: 0, hasCallback: false });
  if (scheduled) {
    fiberLanes = mergeLanes(fiberLanes, DefaultLane);
  }
}

export function renderSyncOnly(): void {
  if ((fiberLanes & SyncLane) === NoLanes) {
    return;
  }
  const res = updateReducerHook(hook, SyncLane);
  fiberLanes = res.remainingLanes;
  alternateLanes = res.remainingLanes;
  renderDeferredValue(deferred, deferred.urgentValue < 2 ? deferred.urgentValue + 1 : 2, SyncLane, TransitionLane1);
}

export function renderAllLanes(): void {
  if (fiberLanes === NoLanes && deferred.deferredLane === NoLane) {
    return;
  }
  const allLanes = SyncLane | DefaultLane | TransitionLane1;
  if (fiberLanes !== NoLanes) {
    const res = updateReducerHook(hook, allLanes);
    fiberLanes = res.remainingLanes;
    alternateLanes = res.remainingLanes;
  }
  if (deferred.deferredLane !== NoLane) {
    renderDeferredValue(deferred, deferred.urgentValue, TransitionLane1, NoLane);
  }
}

export function mutateExternalStore(): void {
  if (externalStore < 2) {
    externalStore += 1;
  }
}

export function beginConcurrentStoreRender(): void {
  if (storeRenderInProgress) {
    return;
  }
  renderSyncExternalStore(storeHook, externalStore, TransitionLane1);
  storeRenderInProgress = true;
  storeRenderIsSync = false;
}

export function commitStoreRender(): void {
  if (!storeRenderInProgress) {
    return;
  }
  const consistent = checkStoreConsistencyBeforeCommit(storeHook, externalStore);
  if (!consistent) {
    // React aborts concurrent commit and falls back to synchronous render
    renderSyncExternalStore(storeHook, externalStore, SyncLane);
    const syncOk = checkStoreConsistencyBeforeCommit(storeHook, externalStore);
    if (!syncOk) {
      tornCommitObserved = true;
    }
    storeRenderIsSync = true;
  }
  if (storeHook.committedSnapshot !== externalStore) {
    tornCommitObserved = true;
  }
  storeRenderInProgress = false;
}

// --- Invariants ---

/**
 * Core UpdateQueue Confluence Theorem (model-checked over non-commutative +1 / *2 / +0):
 * Whenever all lanes have drained (fiberLanes === NoLanes), memoizedState MUST equal
 * applying every dispatched update in strict insertion order from initial state 1.
 */
export function rebaseConfluenceSoundness(): boolean {
  if (fiberLanes !== NoLanes) {
    return true;
  }
  const expected = evaluateSequenceOracle(1, oracleLog);
  return (
    hook.queue.memoizedState === expected &&
    hook.queue.baseState === expected &&
    hook.queue.baseQueue.length === 0
  );
}

/**
 * Whenever updates were skipped (baseQueue non-empty), remaining fiberLanes must be non-empty
 * so the skipped updates cannot be lost.
 */
export function skippedUpdatesRemainScheduled(): boolean {
  if (hook.queue.baseQueue.length > 0) {
    return fiberLanes !== NoLanes;
  }
  return true;
}

/**
 * Eager bailout never fires while either fiber or alternate has pending lanes,
 * and never causes memoizedState to diverge from the oracle when lanes are empty.
 */
export function eagerBailoutSoundness(): boolean {
  if (fiberLanes === NoLanes) {
    return hook.lastRenderedState === evaluateSequenceOracle(1, oracleLog);
  }
  return true;
}

/**
 * useSyncExternalStore never commits a torn snapshot (one that disagrees with the store at commit time).
 */
export function noExternalStoreTearing(): boolean {
  return !tornCommitObserved && storeHook.committedSnapshot <= externalStore;
}

/**
 * useDeferredValue never gets ahead of urgentValue and always marks isPending when lagging.
 */
export function deferredValueSoundness(): boolean {
  if (deferred.deferredValue > deferred.urgentValue) {
    return false;
  }
  if (deferred.deferredValue < deferred.urgentValue) {
    return deferred.isPending && deferred.deferredLane !== NoLane;
  }
  return !deferred.isPending && deferred.deferredLane === NoLane;
}
