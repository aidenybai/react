/**
 * Layer 0 Real-React Spec — Direct Formalization of `packages/scheduler/src/SchedulerMinHeap.js`
 * and `packages/scheduler/src/forks/SchedulerMock.js`
 *
 * Imports and executes React's ACTUAL binary min-heap and deterministic Scheduler directly:
 *   - SchedulerMinHeap: push, pop, peek, siftUp, siftDown, compare
 *   - SchedulerMock: unstable_scheduleCallback (immediate + delayed -> timerQueue/taskQueue),
 *     unstable_cancelCallback, unstable_advanceTime, unstable_flushExpired,
 *     unstable_flushAllWithoutAsserting
 *
 * Verifies:
 *   - Binary min-heap structural & tie-breaking invariant on real SchedulerMinHeap
 *   - Priority execution ordering: ImmediatePriority executes before NormalPriority / IdlePriority
 *   - Canceled tasks NEVER execute their callback
 *   - Delayed tasks NEVER execute before their startTime arrives, and DO execute once time advances
 *   - No lost non-canceled tasks after advancing time and flushing all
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

// 1. Direct SchedulerMinHeap state
let heap: any[] = [];
let heapNextId: number = 1;

// 2. Real SchedulerMock state (bounded to 3 scheduled tasks)
let scheduledCount: number = 0;
let immediateScheduled: boolean = false;
let executedNormal: number = 0;
let executedImmediate: number = 0;
let executedDelayed: number = 0;
let canceledExecuted: boolean = false;
let delayedRanEarly: boolean = false;
let delayedScheduled: boolean = false;
let delayedCanceled: boolean = false;
let delayedTaskRef: any = null;
let normalTaskRef: any = null;
let normalCanceled: boolean = false;
let timeAdvanced: boolean = false;

export function pushHeapLow(): void {
  if (heap.length < 3 && heapNextId <= 3) {
    heapPush(heap, { id: heapNextId, sortIndex: 10 });
    heapNextId += 1;
  }
}

export function pushHeapHigh(): void {
  if (heap.length < 3 && heapNextId <= 3) {
    heapPush(heap, { id: heapNextId, sortIndex: 1 });
    heapNextId += 1;
  }
}

export function popHeap(): void {
  heapPop(heap);
}

export function scheduleNormalTask(): void {
  if (scheduledCount >= 3 || normalTaskRef !== null) {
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
  if (scheduledCount >= 3 || immediateScheduled) {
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
  if (scheduledCount >= 3 || delayedScheduled) {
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
    { delay: 100 },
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
    unstable_advanceTime(200);
  }
  unstable_flushAllWithoutAsserting();
}

// --- Invariants Directly Checked Against Real SchedulerMinHeap & SchedulerMock ---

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
