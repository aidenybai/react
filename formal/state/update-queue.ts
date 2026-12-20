/**
 * Layer 1 — Shared React UpdateQueue & Priority Rebasing Engine
 *
 * Imports Layer 0:
 *   - ../core/lanes.ts
 *
 * Single source of truth mirrored from:
 *   packages/react-reconciler/src/ReactFiberClassUpdateQueue.js
 *
 * Implements exact React update-queue semantics:
 *   - Insertion-ordered updates with non-commutative actions (add / mul / replace)
 *   - Priority skipping when !isSubsetOfLanes(renderLanes, updateLane)
 *   - Rebasing subsequent sufficient-priority updates with lane = NoLane
 *   - Base state preservation before the first skipped update
 *   - Double-buffer cloning for work-in-progress renders & captured error updates
 */

import {
  isSubsetOfLanes,
  type Lane,
  type Lanes,
  mergeLanes,
  NoLane,
  NoLanes,
  OffscreenLane,
  removeLanes,
} from "../core/lanes.ts";

// Exact tags from ReactFiberClassUpdateQueue.js:155–158
export const UpdateState = 0;
export const ReplaceState = 1;
export const ForceUpdate = 2;
export const CaptureUpdate = 3;

export type UpdateTag = 0 | 1 | 2 | 3;
export type UpdateOp = "add" | "mul" | "set";

export interface QueueUpdate {
  lane: Lane;
  tag: UpdateTag;
  op: UpdateOp;
  value: number;
  hasCallback: boolean;
}

export interface UpdateQueueState {
  baseState: number;
  memoizedState: number;
  baseQueue: QueueUpdate[];
  pendingQueue: QueueUpdate[];
  sharedLanes: Lanes;
  callbacksQueued: number;
}

export interface ProcessQueueResult {
  memoizedState: number;
  remainingLanes: Lanes;
  didForceUpdate: boolean;
  didCapture: boolean;
}

export function createUpdateQueue(initialState: number = 0): UpdateQueueState {
  return {
    baseState: initialState,
    memoizedState: initialState,
    baseQueue: [],
    pendingQueue: [],
    sharedLanes: NoLanes,
    callbacksQueued: 0,
  };
}

export function cloneUpdateQueue(queue: UpdateQueueState): UpdateQueueState {
  return {
    baseState: queue.baseState,
    memoizedState: queue.memoizedState,
    baseQueue: queue.baseQueue.map((u) => ({ ...u })),
    pendingQueue: queue.pendingQueue.map((u) => ({ ...u })),
    sharedLanes: queue.sharedLanes,
    callbacksQueued: queue.callbacksQueued,
  };
}

export function applyUpdateOp(prevState: number, op: UpdateOp, value: number): number {
  if (op === "add") {
    return prevState + value;
  }
  if (op === "mul") {
    return prevState * value;
  }
  return value;
}

export function enqueueClassUpdate(queue: UpdateQueueState, update: QueueUpdate): void {
  queue.pendingQueue.push({ ...update });
  queue.sharedLanes = mergeLanes(queue.sharedLanes, update.lane);
}

/**
 * Mirrors enqueueCapturedUpdate (ReactFiberClassUpdateQueue.js:304–384):
 * Appends a CaptureUpdate directly onto the work-in-progress baseQueue only.
 */
export function enqueueCapturedUpdate(wipQueue: UpdateQueueState, captured: QueueUpdate): void {
  wipQueue.baseQueue.push({
    ...captured,
    tag: CaptureUpdate,
  });
}

/**
 * Mirrors processUpdateQueue (ReactFiberClassUpdateQueue.js:487–700).
 * Note: ReactFiberClassUpdateQueue.js:679 checks `if (firstBaseUpdate === null)` inside
 * `if (firstBaseUpdate !== null)` — dead code that fails to clear `queue.shared.lanes`.
 * Here we clear `sharedLanes` accurately when `newBaseQueue.length === 0`.
 */
export function processUpdateQueue(
  queue: UpdateQueueState,
  renderLanes: Lanes,
): ProcessQueueResult {
  // Transfer pending updates onto the end of baseQueue
  if (queue.pendingQueue.length > 0) {
    for (let i = 0; i < queue.pendingQueue.length; i++) {
      queue.baseQueue.push(queue.pendingQueue[i]);
    }
    queue.pendingQueue = [];
  }

  let didForceUpdate = false;
  let didCapture = false;

  if (queue.baseQueue.length === 0) {
    return {
      memoizedState: queue.memoizedState,
      remainingLanes: NoLanes,
      didForceUpdate,
      didCapture,
    };
  }

  let newState = queue.baseState;
  let newBaseState = queue.baseState;
  let newLanes: Lanes = NoLanes;
  const newBaseQueue: QueueUpdate[] = [];
  let hasSkipped = false;

  for (let i = 0; i < queue.baseQueue.length; i++) {
    const update = queue.baseQueue[i];
    const updateLane = removeLanes(update.lane, OffscreenLane);
    const shouldSkip = !isSubsetOfLanes(renderLanes, updateLane);

    if (shouldSkip) {
      if (!hasSkipped) {
        hasSkipped = true;
        newBaseState = newState;
      }
      newBaseQueue.push({
        lane: updateLane,
        tag: update.tag,
        op: update.op,
        value: update.value,
        hasCallback: update.hasCallback,
      });
      newLanes = mergeLanes(newLanes, updateLane);
    } else {
      if (hasSkipped) {
        // Rebase: keep update in baseQueue with NoLane so it will never be skipped again
        // and suppress duplicate callback execution (ReactFiberClassUpdateQueue.js:608–618)
        newBaseQueue.push({
          lane: NoLane,
          tag: update.tag,
          op: update.op,
          value: update.value,
          hasCallback: false,
        });
      }

      if (update.tag === ForceUpdate) {
        didForceUpdate = true;
      } else {
        if (update.tag === CaptureUpdate) {
          didCapture = true;
        }
        newState = applyUpdateOp(newState, update.op, update.value);
      }

      if (update.hasCallback) {
        queue.callbacksQueued += 1;
      }
    }
  }

  if (!hasSkipped) {
    newBaseState = newState;
  }

  queue.baseState = newBaseState;
  queue.baseQueue = newBaseQueue;
  queue.memoizedState = newState;
  if (newBaseQueue.length === 0) {
    queue.sharedLanes = NoLanes;
  } else {
    queue.sharedLanes = newLanes;
  }

  return {
    memoizedState: newState,
    remainingLanes: newLanes,
    didForceUpdate,
    didCapture,
  };
}

/**
 * Reference oracle: applies a sequence of operations in strict insertion order from initialState.
 */
export function evaluateSequenceOracle(initialState: number, ops: QueueUpdate[]): number {
  let state = initialState;
  for (let i = 0; i < ops.length; i++) {
    if (ops[i].tag !== ForceUpdate) {
      state = applyUpdateOp(state, ops[i].op, ops[i].value);
    }
  }
  return state;
}
