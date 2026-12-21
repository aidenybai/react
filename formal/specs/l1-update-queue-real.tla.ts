/**
 * Layer 1 Real-React Spec — Direct Formalization of `packages/react-reconciler/src/ReactFiberClassUpdateQueue.js`
 *
 * Exercises React's actual circular `shared.pending` queue, `cloneUpdateQueue`,
 * `enqueueCapturedUpdate`, and `processUpdateQueue` priority skipping & `NoLane` rebasing.
 */

import {
  CaptureUpdate,
  ClassComponent,
  cloneUpdateQueue,
  createFiberFromTypeAndProps,
  createUpdate,
  createWorkInProgress,
  enqueueCapturedUpdate,
  evaluateArithmeticOps,
  initializeUpdateQueue,
  NoLanes,
  NoMode,
  processUpdateQueue,
  SomeTransitionLane,
  SyncLane,
} from "../lib/reconciler-harness.ts";
import type { ArithmeticOp, RealFiber } from "../lib/types.ts";

const INITIAL_VALUE = 1;
const MAX_OPS = 3;
const CAPTURED_SENTINEL = -999;

interface CounterState {
  v: number;
  captured?: boolean;
}

class CounterClass {}

let current: RealFiber = createFiberFromTypeAndProps(
  CounterClass,
  null,
  null,
  null,
  NoMode,
  NoLanes,
);
current.tag = ClassComponent;
current.memoizedState = { v: INITIAL_VALUE };
initializeUpdateQueue(current);

let oracleOps: ArithmeticOp[] = [];
let totalCallbacksDispatched: number = 0;
let totalCallbacksCommitted: number = 0;

function enqueueOp(
  lane: number,
  op: ArithmeticOp,
  updater: (prev: CounterState) => CounterState,
): void {
  if (oracleOps.length >= MAX_OPS) {
    return;
  }
  const update = createUpdate(lane);
  update.payload = updater;
  update.callback = () => {};

  const shared = current.updateQueue!.shared;
  const pending = shared.pending as { next?: unknown } | null;
  if (pending === null) {
    update.next = update;
  } else {
    update.next = pending.next;
    pending.next = update;
  }
  shared.pending = update;
  current.lanes |= lane;

  oracleOps.push(op);
  totalCallbacksDispatched += 1;
}

function renderAndCommitLanes(renderLanes: number): void {
  const wip: RealFiber = createWorkInProgress(current, null);
  cloneUpdateQueue(current, wip);
  processUpdateQueue(wip, null, null, renderLanes);
  const callbacks = wip.updateQueue!.callbacks;
  if (callbacks !== null) {
    totalCallbacksCommitted += callbacks.length;
    wip.updateQueue!.callbacks = null;
  }
  current = wip;
}

export function enqueueTransitionAdd(): void {
  enqueueOp(SomeTransitionLane, "add", (prev) => ({ v: prev.v + 1 }));
}

export function enqueueSyncMul(): void {
  enqueueOp(SyncLane, "mul", (prev) => ({ v: prev.v * 2 }));
}

export function renderSyncOnlyAndCommit(): void {
  if ((current.lanes & SyncLane) === NoLanes) {
    return;
  }
  renderAndCommitLanes(SyncLane);
}

export function renderAllLanesAndCommit(): void {
  if (current.lanes === NoLanes) {
    return;
  }
  renderAndCommitLanes(SyncLane | SomeTransitionLane);
}

export function stageWipCapturedErrorThenAbort(): void {
  const tempWip: RealFiber = createWorkInProgress(current, null);
  const captured = createUpdate(SyncLane);
  captured.tag = CaptureUpdate;
  captured.payload = { v: CAPTURED_SENTINEL, captured: true };
  enqueueCapturedUpdate(tempWip, captured);
}

// --- Invariants ---

export function nonCommutativeRebaseConfluence(): boolean {
  const queue = current.updateQueue!;
  if (current.lanes !== NoLanes || queue.shared.pending !== null) {
    return true;
  }
  const expected = evaluateArithmeticOps(INITIAL_VALUE, oracleOps);
  const state = current.memoizedState as CounterState;
  return (
    state.v === expected &&
    queue.baseState.v === expected &&
    queue.firstBaseUpdate === null &&
    queue.lastBaseUpdate === null
  );
}

export function skippedUpdatesRemainScheduled(): boolean {
  return current.updateQueue!.firstBaseUpdate === null || current.lanes !== NoLanes;
}

export function callbacksNeverDuplicateOrDrop(): boolean {
  if (totalCallbacksCommitted > totalCallbacksDispatched) {
    return false;
  }
  if (current.lanes === NoLanes && current.updateQueue!.shared.pending === null) {
    return totalCallbacksCommitted === totalCallbacksDispatched;
  }
  return true;
}

export function abortedCaptureNeverLeaksToCurrent(): boolean {
  const state = current.memoizedState as CounterState;
  return state.v !== CAPTURED_SENTINEL && state.captured !== true;
}
