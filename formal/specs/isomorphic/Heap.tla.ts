// @mutant scheduler/src/SchedulerMinHeap.js :: const parentIndex = (index - 1) >>> 1; => const parentIndex = index >>> 1;
// @mutant scheduler/src/SchedulerMinHeap.js :: if (rightIndex < length && compare(right, left) < 0) { => if (false) {
// @mutant scheduler/src/SchedulerMinHeap.js :: return diff !== 0 ? diff : a.id - b.id; => return diff !== 0 ? diff : b.id - a.id;
import * as MinHeap from '../../.source/client/packages/scheduler/src/SchedulerMinHeap.js';

interface Node {
  readonly id: number;
  readonly sortIndex: number;
}

const limit = 6;
const heap: Array<Node> = [];
let made = 0;
let taken: Node | null = null;

export const push = (sortIndex: 0 | 1 | 2) => {
  if (made === limit) return;
  made++;
  taken = null;
  MinHeap.push(heap, {id: made, sortIndex});
};

export const pop = () => {
  if (heap.length > 0) taken = MinHeap.pop(heap) as Node | null;
};

export const peeksAtFirst = () => MinHeap.peek(heap) === (heap.length === 0 ? null : heap[0]);

export const popOfEmptyIsNull = () => heap.length > 0 || MinHeap.pop([]) === null;

const pair = (node: Node): [number, number] => [node.sortIndex, node.id];

/** @refines ./Heap.tla */
export const refinesHeap = () => ({
  heap: heap.map(pair),
  made,
  taken: taken === null ? [] : pair(taken),
});
