/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type {HeapNode} from './types.ts';

export * from '../.react-esm/packages/scheduler/src/SchedulerPriorities.js';
export {
  peek as heapPeek,
  pop as heapPop,
  push as heapPush,
} from '../.react-esm/packages/scheduler/src/SchedulerMinHeap.js';
export * from '../.react-esm/packages/scheduler/src/forks/SchedulerMock.js';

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
