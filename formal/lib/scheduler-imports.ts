/**
 * Shared Real-React Import Hub — Scheduler & Min-Heap
 *
 * Directly re-exports React's actual scheduler source files:
 *   - packages/scheduler/src/SchedulerPriorities.js
 *   - packages/scheduler/src/SchedulerMinHeap.js
 *   - packages/scheduler/src/forks/SchedulerMock.js
 */

export * from "../.react-esm/packages/scheduler/src/SchedulerPriorities.js";
export {
  peek as heapPeek,
  pop as heapPop,
  push as heapPush,
} from "../.react-esm/packages/scheduler/src/SchedulerMinHeap.js";
export * from "../.react-esm/packages/scheduler/src/forks/SchedulerMock.js";

/**
 * Verifies binary min-heap ordering on an actual React `SchedulerMinHeap` array.
 */
export function checkRealMinHeapInvariant(heap: any[]): boolean {
  for (let i = 0; i < heap.length; i++) {
    const left = 2 * i + 1;
    const right = 2 * i + 2;
    if (left < heap.length) {
      const dl = heap[i].sortIndex - heap[left].sortIndex;
      if (dl > 0 || (dl === 0 && heap[i].id > heap[left].id)) {
        return false;
      }
    }
    if (right < heap.length) {
      const dr = heap[i].sortIndex - heap[right].sortIndex;
      if (dr > 0 || (dr === 0 && heap[i].id > heap[right].id)) {
        return false;
      }
    }
  }
  return true;
}
