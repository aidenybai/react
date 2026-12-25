// @mutant babel-plugin-react-compiler/src/HIR/Dominator.js :: newIdom = intersect(pred, newIdom, graph, nodes); => newIdom = pred;
import {computeDominatorTree} from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/HIR/Dominator.js';
import {getChain, makeFunction} from './graph.ts';

type Next = ReadonlyArray<0 | 1 | 2>;
const NEXTS: ReadonlyArray<ReadonlyArray<Next>> = [
  [[1], [1, 2]],
  [[], [2], [0, 2], [1, 2]],
  [[], [0], [1], [1, 2]],
];

// A run of a function with three blocks. `next` is what the blocks chosen so far go to.
let next: Array<Next> = [];
let at: 0 | 1 | 2 = 0;
let seen: Array<number> = [0];
const isCompiled = () => next.length === NEXTS.length;

export const choose = (index: 0 | 1 | 2 | 3) => {
  const own = NEXTS[next.length]?.[index];
  if (own !== undefined) next = [...next, own];
};

export const run = (index: 0 | 1) => {
  const to = isCompiled() ? next[at][index] : undefined;
  if (to === undefined) return;
  at = to;
  if (!seen.includes(to)) seen = [...seen, to].sort();
};

const getDominators = (): Array<Array<number>> => {
  if (!isCompiled()) return [[0], [0, 1, 2], [0, 1, 2]];
  const fn = makeFunction(next.map(ids => (ids.length === 0 ? 'return' : ids)));
  const tree: any = computeDominatorTree(fn);
  return [0, 1, 2].map(id => (fn.body.blocks.has(id) ? getChain(tree, id).sort() : [0, 1, 2]));
};

/** @refines ./Dominator.tla */
export const refinesDominator = () => ({
  isCompiled: isCompiled(),
  next: new Map([0, 1, 2].map(id => [id, new Set(isCompiled() ? next[id] : [])])),
  dom: new Map(getDominators().map((ids, id) => [id, new Set(ids)])),
  at,
  seen: new Set(seen),
});
