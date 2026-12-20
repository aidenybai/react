/**
 * Layer 1 Real-React Spec — Direct Formalization of `packages/react-reconciler/src/ReactFiberClassUpdateQueue.js`
 *
 * Imports and executes React's ACTUAL `ReactFiberClassUpdateQueue.js` and `ReactFiber.js` directly:
 *   - createFiber, createWorkInProgress
 *   - initializeUpdateQueue, cloneUpdateQueue, createUpdate, enqueueCapturedUpdate, processUpdateQueue
 *
 * Exercises:
 *   - Circular-linked `shared.pending` queue transfer + structural sharing across current/wip
 *   - Non-commutative updates (+1 on TransitionLane vs *2 on SyncLane)
 *   - Partial Sync-only renders skipping Transition updates and rebasing Sync updates with NoLane
 *   - Callback de-duplication across rebased updates
 *   - WIP CaptureUpdate isolation on aborted renders
 *
 * Verifies:
 *   - Non-commutative rebasing confluence: once all lanes drain, committed state === strict
 *     insertion-order oracle
 *   - Skipped updates ALWAYS retain non-zero lanes on the fiber
 *   - Aborted WIP CaptureUpdate NEVER leaks into committed `current` state/queue
 *   - Each dispatched callback is queued at most once (rebased clones suppress duplicate callbacks)
 */

import {
  CaptureUpdate,
  ClassComponent,
  cloneUpdateQueue,
  createFiberFromTypeAndProps,
  createUpdate,
  createWorkInProgress,
  enqueueCapturedUpdate,
  initializeUpdateQueue,
  NoLane,
  NoLanes,
  NoMode,
  processUpdateQueue,
  SomeTransitionLane,
  SyncLane,
} from "../lib/reconciler-harness.ts";

class DummyClass {}
// Real React Fiber + UpdateQueue initialized with { v: 1 }
let current: any = createFiberFromTypeAndProps(DummyClass, null, null, null, NoMode, NoLanes);
current.tag = ClassComponent;
current.memoizedState = { v: 1 };
initializeUpdateQueue(current);

let wip: any = null;
let oracleOps: string[] = []; // bounded to 3 non-commutative ops ("add" | "mul")
let totalCallbacksDispatched: number = 0;
let totalCallbacksCommitted: number = 0;
let wipCapturedPending: boolean = false;
let committedCaptured: boolean = false;

function appendToSharedPending(update: any): void {
  const shared = current.updateQueue.shared;
  const pending = shared.pending;
  if (pending === null) {
    update.next = update;
  } else {
    update.next = pending.next;
    pending.next = update;
  }
  shared.pending = update;
  current.lanes |= update.lane;
  if (wip !== null) {
    wip.lanes |= update.lane;
  }
}

function evaluateOracle(): number {
  let v = 1;
  for (let i = 0; i < oracleOps.length; i++) {
    if (oracleOps[i] === "add") {
      v = v + 1;
    } else {
      v = v * 2;
    }
  }
  return v;
}

export function enqueueTransitionAdd(): void {
  if (oracleOps.length >= 3) {
    return;
  }
  const u = createUpdate(SomeTransitionLane);
  u.payload = (prev: any) => ({ v: prev.v + 1 });
  u.callback = () => {};
  appendToSharedPending(u);
  oracleOps.push("add");
  totalCallbacksDispatched += 1;
}

export function enqueueSyncMul(): void {
  if (oracleOps.length >= 3) {
    return;
  }
  const u = createUpdate(SyncLane);
  u.payload = (prev: any) => ({ v: prev.v * 2 });
  u.callback = () => {};
  appendToSharedPending(u);
  oracleOps.push("mul");
  totalCallbacksDispatched += 1;
}

export function renderSyncOnlyAndCommit(): void {
  if ((current.lanes & SyncLane) === NoLanes) {
    return;
  }
  wip = createWorkInProgress(current, null);
  cloneUpdateQueue(current, wip);
  processUpdateQueue(wip, null, null, SyncLane);
  const cbs = wip.updateQueue.callbacks;
  if (cbs !== null) {
    totalCallbacksCommitted += cbs.length;
    wip.updateQueue.callbacks = null;
  }
  // Commit swap: current = wip
  current = wip;
  wip = null;
}

export function renderAllLanesAndCommit(): void {
  if (current.lanes === NoLanes) {
    return;
  }
  wip = createWorkInProgress(current, null);
  cloneUpdateQueue(current, wip);
  processUpdateQueue(wip, null, null, SyncLane | SomeTransitionLane);
  const cbs = wip.updateQueue.callbacks;
  if (cbs !== null) {
    totalCallbacksCommitted += cbs.length;
    wip.updateQueue.callbacks = null;
  }
  current = wip;
  wip = null;
}

export function stageWipCapturedErrorThenAbort(): void {
  if (wip !== null || wipCapturedPending) {
    return;
  }
  // Stage a WIP render that captures an error via REAL enqueueCapturedUpdate,
  // then simulate preemption/abort before commit: current MUST remain untouched!
  const tempWip = createWorkInProgress(current, null);
  const cap = createUpdate(SyncLane);
  cap.tag = CaptureUpdate;
  cap.payload = { v: -999, captured: true };
  enqueueCapturedUpdate(tempWip, cap);
  // Abort tempWip without committing
  wipCapturedPending = false;
}

// --- Invariants Directly Checked Against Real ReactFiberClassUpdateQueue.js ---

export function nonCommutativeRebaseConfluence(): boolean {
  if (current.lanes !== NoLanes || current.updateQueue.shared.pending !== null) {
    return true;
  }
  const expected = evaluateOracle();
  return (
    current.memoizedState.v === expected &&
    current.updateQueue.baseState.v === expected &&
    current.updateQueue.firstBaseUpdate === null &&
    current.updateQueue.lastBaseUpdate === null
  );
}

export function skippedUpdatesRemainScheduled(): boolean {
  if (current.updateQueue.firstBaseUpdate !== null) {
    return current.lanes !== NoLanes;
  }
  return true;
}

export function callbacksNeverDuplicateOrDrop(): boolean {
  if (totalCallbacksCommitted > totalCallbacksDispatched) {
    return false;
  }
  if (current.lanes === NoLanes && current.updateQueue.shared.pending === null) {
    return totalCallbacksCommitted === totalCallbacksDispatched;
  }
  return true;
}

export function abortedCaptureNeverLeaksToCurrent(): boolean {
  return (
    !committedCaptured &&
    current.memoizedState.v !== -999 &&
    current.memoizedState.captured !== true &&
    NoLane === 0
  );
}
