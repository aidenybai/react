/**
 * Layer 0 Spec — React Lanes & Scheduler Min-Heap Verification
 *
 * Imports shared primitives directly from:
 *   - ../core/lanes.ts
 *   - ../core/scheduler.ts
 *
 * Verifies:
 *   - Lane priority ordering & SyncUpdateLanes precedence
 *   - Starvation expiration eligibility (Idle & RetryLanes never expire)
 *   - Suspension / ping / prewarm lane monotonicity
 *   - Entanglement closure at render start (matching ReactFiberLane.js:440–453)
 *   - Scheduler min-heap structural invariant & ensureRootIsScheduled deduplication
 */

import {
  AllValidLanes,
  createRootLaneState,
  getEntangledLanes,
  getHighestPriorityLane,
  getNextLanes,
  IdleLane,
  isSubsetOfLanes,
  markLaneExpired,
  markRootEntangled,
  markRootFinished,
  markRootPinged,
  markRootSuspended,
  markRootUpdated,
  NoLane,
  NoLanes,
  NonIdleLanes,
  RetryLane1,
  RetryLanes,
  type RootLaneState,
  SyncLane,
  TransitionLane1,
  TransitionLane2,
} from "../core/lanes.ts";
import {
  createTask,
  heapPeek,
  heapPop,
  heapPush,
  isValidMinHeap,
  lanesToSchedulerPriority,
  NoPriority,
  type SchedulerTask,
} from "../core/scheduler.ts";

let root: RootLaneState = createRootLaneState();
let wipLanes: number = NoLanes;
let wipStartEntangled: number = NoLanes;
let taskQueue: SchedulerTask[] = [];

function ensureScheduled(): void {
  const next = getNextLanes(root, wipLanes, false);
  if (next === NoLanes) {
    return;
  }
  const prio = lanesToSchedulerPriority(next);
  if (prio === NoPriority) {
    return;
  }
  // Mirrors ensureRootIsScheduled: reuse existing scheduled callback at same priority
  for (let i = 0; i < taskQueue.length; i++) {
    if (taskQueue[i].priorityLevel === prio) {
      return;
    }
  }
  if (taskQueue.length < 3) {
    heapPush(taskQueue, createTask(prio, prio, 0));
  }
}

export function scheduleSync(): void {
  markRootUpdated(root, SyncLane);
  ensureScheduled();
}

export function scheduleTransition1(): void {
  markRootUpdated(root, TransitionLane1);
  ensureScheduled();
}

export function scheduleTransition2(): void {
  markRootUpdated(root, TransitionLane2);
  if (isSubsetOfLanes(root.pendingLanes, TransitionLane1)) {
    markRootEntangled(root, TransitionLane1 | TransitionLane2);
  }
  ensureScheduled();
}

export function scheduleIdle(): void {
  markRootUpdated(root, IdleLane);
  ensureScheduled();
}

export function beginRender(): void {
  const next = getNextLanes(root, wipLanes, false);
  if (next === NoLanes) {
    return;
  }
  wipLanes = getEntangledLanes(root, next);
  wipStartEntangled =
    (wipLanes & root.entangledLanes) !== NoLanes
      ? root.entanglementMask & root.pendingLanes
      : NoLanes;
}

export function suspendWip(): void {
  if (wipLanes === NoLanes) {
    return;
  }
  markRootSuspended(root, wipLanes, true);
  wipLanes = NoLanes;
  wipStartEntangled = NoLanes;
}

export function pingSuspended(): void {
  if (root.suspendedLanes === NoLanes) {
    return;
  }
  markRootPinged(root, getHighestPriorityLane(root.suspendedLanes));
  ensureScheduled();
}

export function expireStarved(): void {
  markLaneExpired(root, TransitionLane1);
  markLaneExpired(root, IdleLane);
  markLaneExpired(root, RetryLane1);
}

export function commitWip(): void {
  if (wipLanes === NoLanes) {
    return;
  }
  const remaining = root.pendingLanes & ~wipLanes;
  markRootFinished(root, remaining);
  wipLanes = NoLanes;
  wipStartEntangled = NoLanes;
  if (taskQueue.length > 0) {
    heapPop(taskQueue);
  }
  ensureScheduled();
}

// --- Invariants ---

export function validBitmasks(): boolean {
  return (
    isSubsetOfLanes(AllValidLanes, root.pendingLanes) &&
    isSubsetOfLanes(root.pendingLanes, root.suspendedLanes) &&
    isSubsetOfLanes(root.suspendedLanes, root.pingedLanes) &&
    isSubsetOfLanes(root.pendingLanes, root.expiredLanes) &&
    isSubsetOfLanes(root.pendingLanes, root.entangledLanes)
  );
}

export function idleAndRetryNeverExpire(): boolean {
  return (root.expiredLanes & (IdleLane | RetryLanes)) === NoLanes;
}

export function highestLaneIsSingleBit(): boolean {
  const h = getHighestPriorityLane(root.pendingLanes);
  if (root.pendingLanes === NoLanes) {
    return h === NoLane;
  }
  return h !== NoLane && (h & (h - 1)) === 0 && (root.pendingLanes & h) === h;
}

export function nonIdlePrecedesIdle(): boolean {
  const next = getNextLanes(root, NoLanes, false);
  if ((root.pendingLanes & NonIdleLanes) !== NoLanes && next !== NoLanes) {
    return (next & IdleLane) === NoLanes;
  }
  return true;
}

export function entanglementAppliedAtRenderStart(): boolean {
  if (wipLanes === NoLanes) {
    return wipStartEntangled === NoLanes;
  }
  return isSubsetOfLanes(wipLanes, wipStartEntangled);
}

export function schedulerHeapValid(): boolean {
  if (!isValidMinHeap(taskQueue)) {
    return false;
  }
  const top = heapPeek(taskQueue);
  if (top === null) {
    return taskQueue.length === 0;
  }
  for (let i = 0; i < taskQueue.length; i++) {
    if (taskQueue[i].sortIndex < top.sortIndex) {
      return false;
    }
  }
  return true;
}
