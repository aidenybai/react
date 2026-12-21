/**
 * Layer 0 Real-React Spec — Direct Formalization of `packages/scheduler/src/SchedulerMinHeap.js`
 * and `packages/scheduler/src/forks/SchedulerMock.js`
 *
 * Exercises React's actual binary min-heap and deterministic task/timer queue scheduler:
 *   - Binary min-heap ordering & tie-breaking (`push`, `pop`, `peek`)
 *   - Priority scheduling, delayed task timer promotion, cancellation, and expired flushes
 */

import {
  checkRealMinHeapInvariant,
  heapPeek,
  heapPop,
  heapPush,
  IdlePriority,
  ImmediatePriority,
  NormalPriority,
  unstable_advanceTime,
  unstable_cancelCallback,
  unstable_flushAllWithoutAsserting,
  unstable_flushExpired,
  unstable_scheduleCallback,
} from "../lib/scheduler-imports.ts";
import type { HeapNode, SchedulerTaskRef } from "../lib/types.ts";

const MAX_HEAP_OPS = 3;
const MAX_SCHEDULED_TASKS = 3;
const DELAY_MS = 100;
const ADVANCE_MS = 200;

let heap: HeapNode[] = [];
let heapNextId: number = 1;

let scheduledCount: number = 0;
let immediateScheduled: boolean = false;
let delayedScheduled: boolean = false;
let normalCanceled: boolean = false;
let delayedCanceled: boolean = false;
let normalTaskRef: SchedulerTaskRef | null = null;
let delayedTaskRef: SchedulerTaskRef | null = null;

let executedNormal: number = 0;
let executedImmediate: number = 0;
let executedDelayed: number = 0;
let canceledExecuted: boolean = false;
let delayedRanEarly: boolean = false;
let timeAdvanced: boolean = false;

function pushHeapNode(sortIndex: number): void {
  if (heap.length < MAX_HEAP_OPS && heapNextId <= MAX_HEAP_OPS) {
    heapPush(heap, { id: heapNextId, sortIndex });
    heapNextId += 1;
  }
}

export function pushHeapLow(): void {
  pushHeapNode(10);
}

export function pushHeapHigh(): void {
  pushHeapNode(1);
}

export function popHeap(): void {
  heapPop(heap);
}

export function scheduleNormalTask(): void {
  if (scheduledCount >= MAX_SCHEDULED_TASKS || normalTaskRef !== null) {
    return;
  }
  scheduledCount += 1;
  normalTaskRef = unstable_scheduleCallback(NormalPriority, () => {
    if (normalCanceled) {
      canceledExecuted = true;
    }
    executedNormal += 1;
    return null;
  });
}

export function scheduleImmediateTask(): void {
  if (scheduledCount >= MAX_SCHEDULED_TASKS || immediateScheduled) {
    return;
  }
  scheduledCount += 1;
  immediateScheduled = true;
  unstable_scheduleCallback(ImmediatePriority, () => {
    executedImmediate += 1;
    return null;
  });
}

export function scheduleDelayedIdleTask(): void {
  if (scheduledCount >= MAX_SCHEDULED_TASKS || delayedScheduled) {
    return;
  }
  scheduledCount += 1;
  delayedScheduled = true;
  delayedTaskRef = unstable_scheduleCallback(
    IdlePriority,
    () => {
      if (delayedCanceled) {
        canceledExecuted = true;
      }
      if (!timeAdvanced) {
        delayedRanEarly = true;
      }
      executedDelayed += 1;
      return null;
    },
    { delay: DELAY_MS },
  );
}

export function cancelNormalTask(): void {
  if (normalTaskRef !== null && !normalCanceled && executedNormal === 0) {
    normalCanceled = true;
    unstable_cancelCallback(normalTaskRef);
  }
}

export function cancelDelayedTask(): void {
  if (delayedTaskRef !== null && !delayedCanceled && executedDelayed === 0) {
    delayedCanceled = true;
    unstable_cancelCallback(delayedTaskRef);
  }
}

export function flushExpiredNow(): void {
  unstable_flushExpired();
}

export function advanceTimeAndFlushAll(): void {
  if (!timeAdvanced) {
    timeAdvanced = true;
    unstable_advanceTime(ADVANCE_MS);
  }
  unstable_flushAllWithoutAsserting();
}

// --- Invariants ---

export function minHeapSound(): boolean {
  if (!checkRealMinHeapInvariant(heap)) {
    return false;
  }
  return heap.length === 0 ? heapPeek(heap) === null : heapPeek(heap) === heap[0];
}

export function canceledTasksNeverRun(): boolean {
  return !canceledExecuted;
}

export function delayedTasksRespectStartTime(): boolean {
  return !delayedRanEarly;
}

export function executionCountsBounded(): boolean {
  return (
    executedNormal <= 1 &&
    executedImmediate <= 1 &&
    executedDelayed <= 1 &&
    (!normalCanceled || executedNormal === 0) &&
    (!delayedCanceled || executedDelayed === 0)
  );
}
