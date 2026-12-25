// @mutant react-reconciler/src/ReactChildFiber.js :: if (oldIndex < lastPlacedIndex) { => if (oldIndex > lastPlacedIndex) {
// @mutant react-reconciler/src/ReactFiberCommitHostEffects.js :: if (!(node.flags & Placement)) { => if (true) {
import {createRoot, flushSync, observer, React, world} from '../../src/tree.ts';

/** The old index of a child of the new list, or 0 for a child that is new. */
type Old = 0 | 1 | 2 | 3;

const count = 4;
const root = createRoot();
const render = (keys: ReadonlyArray<string>) => {
  flushSync(() => root.render(keys.map(key => React.createElement('i', {key, value: key}))));
  world.settle();
};
/** The nodes on the screen, by their numbers in the new list. */
const getOrder = (keys: ReadonlyArray<string>) =>
  root.container.children.map(node => keys.indexOf(node.value) + 1).filter(child => child !== 0);

let phase: 'start' | 'render' | 'commit' | 'done' = 'start';
let from: ReadonlyArray<number> = [0, 0, 0, 0];
/** What the commit did: the child of each insertion, and the order after it. */
let insertions: ReadonlyArray<{child: number; order: ReadonlyArray<number>}> = [];
let next = 1;
let order: ReadonlyArray<number> = [];

render(['1', '2', '3']);

/** React does all of its work here. `step` goes through what it did. */
export const begin = (first: Old, second: Old, third: Old, fourth: Old) => {
  const chosen = [first, second, third, fourth];
  const kept = chosen.filter(old => old !== 0);
  if (phase !== 'start' || new Set(kept).size !== kept.length) return;
  from = chosen;
  const keys = chosen.map((old, index) => (old === 0 ? `new ${index}` : `${old}`));
  order = getOrder(keys);
  const found: Array<{child: number; order: ReadonlyArray<number>}> = [];
  observer.inserted = (_parent, node) => {
    found.push({child: keys.indexOf(node.value) + 1, order: getOrder(keys)});
  };
  render(keys);
  observer.inserted = null;
  insertions = found;
  phase = 'render';
};

const isMoved = (child: number) => insertions.some(insertion => insertion.child === child);

/** @fair */
export const step = () => {
  if (phase === 'start' || phase === 'done') return;
  if (next > count) {
    if (phase === 'render') next = 1;
    phase = phase === 'render' ? 'commit' : 'done';
    return;
  }
  const insertion = insertions.find(({child}) => child === next);
  if (phase === 'commit' && insertion !== undefined) order = insertion.order;
  next++;
};

const getStays = () =>
  phase === 'start'
    ? []
    : [1, 2, 3, 4].filter(child => !isMoved(child) && (phase !== 'render' || child < next));

/** The insertions happen in the order of the new list, and each child has at most one. */
export const insertsInOrder = () =>
  insertions.every(({child}, index) => index === 0 || insertions[index - 1].child < child);

/** @refines ./Placement.tla */
export const refinesPlacement = () => ({
  from,
  phase,
  next,
  last: Math.max(0, ...getStays().map(child => from[child - 1])),
  stays: new Set(getStays()),
  order: new Set(order.flatMap((a, index) => order.slice(index + 1).map(b => [a, b]))),
});
