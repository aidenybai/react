/**
 * Shared Real-React Import Hub — Scheduler & Min-Heap
 *
 * Directly re-exports React's actual scheduler source files:
 *   - packages/scheduler/src/SchedulerPriorities.js
 *   - packages/scheduler/src/SchedulerMinHeap.js
 *   - packages/scheduler/src/forks/SchedulerMock.js
 */

import type { HeapNode } from "./types.ts";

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
export function checkRealMinHeapInvariant(heap: HeapNode[]): boolean {
  for (let i = 0; i < heap.length; i++) {
    const left = 2 * i + 1;
    const right = 2 * i + 2;
    if (left < heap.length) {
      const diff = heap[i].sortIndex - heap[left].sortIndex;
      if (diff > 0 || (diff === 0 && heap[i].id > heap[left].id)) {
        return false;
      }
    }
    if (right < heap.length) {
      const diff = heap[i].sortIndex - heap[right].sortIndex;
      if (diff > 0 || (diff === 0 && heap[i].id > heap[right].id)) {
        return false;
      }
    }
  }
  return true;
}
