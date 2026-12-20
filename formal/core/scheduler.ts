/**
 * Layer 0 — Canonical React Scheduler Priorities & Min-Heap Task Queue
 *
 * Single source of truth mirrored from:
 *   packages/scheduler/src/SchedulerPriorities.js
 *   packages/scheduler/src/SchedulerMinHeap.js
 *   packages/scheduler/src/SchedulerFeatureFlags.js
 *   packages/scheduler/src/forks/Scheduler.js
 */

import {
  DefaultLane,
  getHighestPriorityLane,
  IdleLane,
  InputContinuousLane,
  type Lanes,
  NoLanes,
  SyncHydrationLane,
  SyncLane,
} from "./lanes.ts";

export type PriorityLevel = 0 | 1 | 2 | 3 | 4 | 5;

export const NoPriority: PriorityLevel = 0;
export const ImmediatePriority: PriorityLevel = 1;
export const UserBlockingPriority: PriorityLevel = 2;
export const NormalPriority: PriorityLevel = 3;
export const LowPriority: PriorityLevel = 4;
export const IdlePriority: PriorityLevel = 5;

// Mirrors SchedulerFeatureFlags.js & Scheduler.js timeout constants
export const IMMEDIATE_PRIORITY_TIMEOUT = -1;
export const USER_BLOCKING_PRIORITY_TIMEOUT = 250;
export const NORMAL_PRIORITY_TIMEOUT = 5000;
export const LOW_PRIORITY_TIMEOUT = 10000;
export const IDLE_PRIORITY_TIMEOUT = 1073741823; // maxSigned31BitInt = 2^30 - 1

export interface SchedulerTask {
  id: number;
  priorityLevel: PriorityLevel;
  startTime: number;
  expirationTime: number;
  sortIndex: number;
  canceled: boolean;
}

export function timeoutForPriority(priorityLevel: PriorityLevel): number {
  switch (priorityLevel) {
    case ImmediatePriority:
      return IMMEDIATE_PRIORITY_TIMEOUT;
    case UserBlockingPriority:
      return USER_BLOCKING_PRIORITY_TIMEOUT;
    case IdlePriority:
      return IDLE_PRIORITY_TIMEOUT;
    case LowPriority:
      return LOW_PRIORITY_TIMEOUT;
    case NormalPriority:
    default:
      return NORMAL_PRIORITY_TIMEOUT;
  }
}

/**
 * Mirrors lanesToEventPriority -> eventPriorityToSchedulerPriority in ReactFiberRootScheduler.js.
 */
export function lanesToSchedulerPriority(lanes: Lanes): PriorityLevel {
  if (lanes === NoLanes) {
    return NoPriority;
  }
  const highest = getHighestPriorityLane(lanes);
  if (highest <= SyncLane || highest === SyncHydrationLane) {
    return ImmediatePriority;
  }
  if (highest <= InputContinuousLane) {
    return UserBlockingPriority;
  }
  if (highest <= DefaultLane || highest < IdleLane) {
    return NormalPriority;
  }
  return IdlePriority;
}

// Verbatim SchedulerMinHeap.js comparator & heap operations
export function compareTasks(a: SchedulerTask, b: SchedulerTask): number {
  const diff = a.sortIndex - b.sortIndex;
  return diff !== 0 ? diff : a.id - b.id;
}

export function heapPeek(heap: SchedulerTask[]): SchedulerTask | null {
  return heap.length === 0 ? null : heap[0];
}

export function heapPush(heap: SchedulerTask[], node: SchedulerTask): void {
  const index = heap.length;
  heap.push(node);
  siftUp(heap, node, index);
}

export function heapPop(heap: SchedulerTask[]): SchedulerTask | null {
  if (heap.length === 0) {
    return null;
  }
  const first = heap[0];
  const last = heap.pop()!;
  if (last !== first) {
    heap[0] = last;
    siftDown(heap, last, 0);
  }
  return first;
}

function siftUp(heap: SchedulerTask[], node: SchedulerTask, i: number): void {
  let index = i;
  while (index > 0) {
    const parentIndex = (index - 1) >>> 1;
    const parent = heap[parentIndex];
    if (compareTasks(parent, node) > 0) {
      heap[parentIndex] = node;
      heap[index] = parent;
      index = parentIndex;
    } else {
      return;
    }
  }
}

function siftDown(heap: SchedulerTask[], node: SchedulerTask, i: number): void {
  let index = i;
  const length = heap.length;
  const halfLength = length >>> 1;
  while (index < halfLength) {
    const leftIndex = (index + 1) * 2 - 1;
    const left = heap[leftIndex];
    const rightIndex = leftIndex + 1;
    const right = heap[rightIndex];

    if (compareTasks(left, node) < 0) {
      if (rightIndex < length && compareTasks(right, left) < 0) {
        heap[index] = right;
        heap[rightIndex] = node;
        index = rightIndex;
      } else {
        heap[index] = left;
        heap[leftIndex] = node;
        index = leftIndex;
      }
    } else if (rightIndex < length && compareTasks(right, node) < 0) {
      heap[index] = right;
      heap[rightIndex] = node;
      index = rightIndex;
    } else {
      return;
    }
  }
}

export function isValidMinHeap(heap: SchedulerTask[]): boolean {
  for (let i = 0; i < heap.length; i++) {
    const left = 2 * i + 1;
    const right = 2 * i + 2;
    if (left < heap.length && compareTasks(heap[i], heap[left]) > 0) {
      return false;
    }
    if (right < heap.length && compareTasks(heap[i], heap[right]) > 0) {
      return false;
    }
  }
  return true;
}

export function createTask(
  id: number,
  priorityLevel: PriorityLevel,
  currentTime: number,
): SchedulerTask {
  const expirationTime = currentTime + timeoutForPriority(priorityLevel);
  return {
    id,
    priorityLevel,
    startTime: currentTime,
    expirationTime,
    sortIndex: expirationTime,
    canceled: false,
  };
}
