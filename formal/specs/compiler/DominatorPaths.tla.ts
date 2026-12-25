// @mutant babel-plugin-react-compiler/src/HIR/Dominator.js :: preds: block.preds, => preds: new Set([...block.preds].slice(0, 1)),
// @mutant babel-plugin-react-compiler/src/HIR/Dominator.js :: } else if (block.terminal.kind === 'throw' && includeThrowsAsExitNode) { => } else if (block.terminal.kind === 'throw') {
import {
  computeDominatorTree,
  computePostDominatorTree,
} from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/HIR/Dominator.js';
import {computeUnconditionalBlocks} from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/HIR/ComputeUnconditionalBlocks.js';
import {check} from '../../src/World.ts';
import {getChain, getNext, makeFunction, type End} from './graph.ts';

/** The nodes that a walk from `from` reaches without `without`. */
const reach = (
  from: number,
  without: number,
  next: (id: number) => ReadonlyArray<number>,
): Set<number> => {
  const seen = new Set<number>();
  const visit = (id: number) => {
    if (id === without || seen.has(id)) return;
    seen.add(id);
    next(id).forEach(visit);
  };
  visit(from);
  return seen;
};

const isSame = (a: Iterable<number>, b: Iterable<number>) =>
  [...a].sort().join() === [...b].sort().join();

const dominatorsAreOnEveryPath = (ends: ReadonlyArray<End>) => {
  const fn = makeFunction(ends);
  const ids: Array<number> = [...fn.body.blocks.keys()];
  const next = (id: number) => getNext(ends[id]);
  const tree: any = computeDominatorTree(fn);
  for (const id of ids) {
    const expected = ids.filter(other => !reach(0, other, next).has(id));
    check(isSame(getChain(tree, id), expected), 'the dominators are the blocks on every path');
  }
};

const EXIT = 9;
/** With `includeThrowsAsExitNode` no pass calls it. Then a loop without an exit makes `get` fail. */
const postDominatorsAreOnEveryPath = (ends: ReadonlyArray<End>) => {
  const fn = makeFunction(ends);
  fn.env.nextBlockId = EXIT;
  const ids: Array<number> = [...fn.body.blocks.keys()];
  const next = (id: number) => (ends[id] === 'return' ? [EXIT] : getNext(ends[id] ?? []));
  const tree: any = computePostDominatorTree(fn, {includeThrowsAsExitNode: false});
  for (const id of ids) {
    const canExit = reach(id, -1, next).has(EXIT);
    // A block that never gets to the exit has only itself.
    const expected = canExit
      ? [...ids, EXIT].filter(other => !reach(id, other, next).has(EXIT))
      : [id];
    check(isSame(getChain(tree, id), expected), 'every path to the exit has the post dominators');
  }
};

/** The blocks where a hook may be called: the ones on every path from the start to a return. */
const unconditionalBlocksAreOnEveryPath = (ends: ReadonlyArray<End>) => {
  const fn = makeFunction(ends);
  fn.env.nextBlockId = EXIT;
  const next = (id: number) => (ends[id] === 'return' ? [EXIT] : getNext(ends[id] ?? []));
  const expected = reach(0, -1, next).has(EXIT)
    ? [...fn.body.blocks.keys()].filter(other => !reach(0, other, next).has(EXIT))
    : [0];
  check(isSame((computeUnconditionalBlocks as any)(fn), expected), 'the blocks on every path');
};

type Shape = 'return' | 'throw' | '1' | '01' | '13' | '23';
const parse = (shape: string): End =>
  shape === 'return' || shape === 'throw' ? shape : [...shape].map(Number);

/** Every graph of four blocks whose blocks end in these ways. */
export const treesOfFourBlocks = (
  first: '1' | '12',
  second: Shape,
  third: Shape,
  fourth: 'return' | '1' | '2',
) => {
  const ends = [first, second, third, fourth].map(shape => parse(shape));
  dominatorsAreOnEveryPath(ends);
  postDominatorsAreOnEveryPath(ends);
  unconditionalBlocksAreOnEveryPath(ends);
};
