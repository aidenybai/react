// @mutant react-reconciler/src/ReactFiberTreeContext.js :: const slot = index + 1; => const slot = index;
import {
  getSuspendedTreeContext,
  getTreeId,
  popTreeContext,
  pushTreeId,
} from '../../.source/tree/packages/react-reconciler/src/ReactFiberTreeContext.js';

interface Step {
  readonly forks: number;
  readonly index: number;
}

/** The two components are reached after this many steps in all. */
const limit = 3;
let phase: 'same' | 'apart' | 'below' = 'same';
let first: ReadonlyArray<Step> = [];
let second: ReadonlyArray<Step> = [];
let split = 1;

/** The id that `useId` of a component at `path` uses, and the place value above it. */
const visit = (path: ReadonlyArray<Step>) => {
  const fibers = path.map(() => ({})) as Array<any>;
  path.forEach(({forks, index}, depth) => pushTreeId(fibers[depth], forks, index));
  const id = parseInt(getTreeId(), 32);
  const context = getSuspendedTreeContext();
  for (const fiber of fibers.reverse()) popTreeContext(fiber);
  if (context === null) return {id, unit: 1};
  const leadingBit = 2 ** (31 - Math.clz32(context.id));
  return {id, unit: leadingBit * 32 ** context.overflow.length};
};

const isFull = () => Math.max(first.length, second.length) === limit;

/** Both components are in child `index` of the next list, or the first is what has the list. */
export const stepTogether = (forks: 1 | 5, index: 0 | 1 | 2) => {
  if (phase !== 'same' || index >= forks || isFull()) return;
  first = [...first, {forks, index}];
  second = first;
};

export const part = (forks: 3 | 5, index: 0 | 1 | 2, other: 0 | 1 | 2) => {
  if (phase !== 'same' || index === other || isFull()) return;
  second = [...first, {forks, index: other}];
  first = [...first, {forks, index}];
  split = visit(first).unit;
  phase = 'apart';
};

export const reach = (forks: 1 | 5, index: 0 | 1 | 2) => {
  if (phase !== 'same' || index >= forks || isFull()) return;
  second = [...second, {forks, index}];
  phase = 'below';
};

export const stepFirst = (forks: 1 | 3, index: 0 | 1) => {
  if (phase !== 'apart' || index >= forks || isFull()) return;
  first = [...first, {forks, index}];
};

export const stepSecond = (forks: 1 | 3, index: 0 | 1) => {
  if (phase === 'same' || index >= forks || isFull()) return;
  second = [...second, {forks, index}];
};

/** @refines ./TreeIds.tla */
export const refinesTreeIds = () => {
  const one = visit(first);
  const two = visit(second);
  return {phase, first: one.id, unit: one.unit, second: two.id, other: two.unit, split};
};
