// @mutant babel-plugin-react-compiler/src/Inference/InferMutationAliasingRanges.js :: for (const edge of node.edges) { => for (const edge of []) {
// @mutant babel-plugin-react-compiler/src/Inference/InferMutationAliasingRanges.js :: for (const [alias, when] of node.maybeAliases) { => for (const [alias, when] of []) {
import {inferMutationAliasingRanges} from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/Inference/InferMutationAliasingRanges.js';
import {check} from '../../src/World.ts';
import {getMisses, type Block, type Effect} from './effects.ts';

/**
 * The range of a value covers each change of it, however the function runs: what `Aliasing.tla`
 * proves for its search, checked for the pass. The functions make two values, 0 and 1, have two
 * more effects, and change a value after the branch or in the loop.
 */
type Shape = 'line' | 'branch' | 'nested' | 'loop';
type Flow = 'none' | 'assign' | 'maybeAlias' | 'part' | 'captureInto' | 'captureFrom';
type Change = 'mutate' | 'mutateAll';

const makeFlow = (flow: Flow, into: number, from: 0 | 1): ReadonlyArray<Effect> => {
  if (flow === 'none') return [];
  if (flow === 'captureInto') return [['capture', from, 1 - from]];
  if (flow === 'captureFrom') return [['capture', 1 - from, from]];
  return [[flow, into, from]];
};
/** The version that an effect made, or the one that it read. */
const getMade = (effects: ReadonlyArray<Effect>, from: number): number =>
  effects.length > 0 && effects[0][0] !== 'capture' ? effects[0][1] : from;

const makeProgram = (
  shape: Shape,
  first: Flow,
  second: Flow,
  from: 0 | 1,
  change: Change,
  target: 'phi' | 'zero' | 'one',
): ReadonlyArray<Block> => {
  const start: ReadonlyArray<Effect> = [['create', 0], ['create', 1], ...makeFlow(first, 2, 0)];
  const inner = makeFlow(second, 3, from);
  const operand = getMade(start.slice(2), 0);
  const other = getMade(inner, from);
  const phi = {into: 4, from: [other, operand]};
  const own = target === 'phi' ? 4 : target === 'zero' ? 0 : 1;
  // The function loads the variable of a phi before it uses it.
  const changes: ReadonlyArray<Effect> =
    own === 4
      ? [
          ['assign', 5, 4],
          [change, 5],
        ]
      : [[change, own]];
  if (shape === 'line') {
    return [
      {
        before: [],
        next: [],
        effects: [...start, ...inner, ['assign', 4, other], ...changes],
      },
    ];
  }
  if (shape === 'branch') {
    return [
      {before: [], next: [1, 2], effects: start},
      {before: [0], next: [2], effects: inner},
      {before: [1, 0], next: [], phis: [phi], effects: changes},
    ];
  }
  if (shape === 'nested') {
    return [
      {before: [], next: [1, 4], effects: start},
      {before: [0], next: [2, 3], effects: []},
      {before: [1], next: [3], effects: inner},
      {before: [2, 1], next: [4], phis: [{into: 6, from: [other, operand]}], effects: []},
      {before: [3, 0], next: [], phis: [{into: 4, from: [6, operand]}], effects: changes},
    ];
  }
  return [
    {before: [], next: [1], effects: start},
    {before: [2, 0], next: [2, 3], phis: [phi], effects: []},
    {before: [1], next: [1], effects: [...inner, ...changes]},
    {before: [1], next: [], effects: []},
  ];
};

export const rangesCoverEachChange = (
  shape: Shape,
  first: Flow,
  second: Flow,
  from: 0 | 1,
  change: Change,
  target: 'phi' | 'zero' | 'one',
) => {
  const program = makeProgram(shape, first, second, from, change, target);
  for (const miss of getMisses(program, inferMutationAliasingRanges as any, 6)) {
    // repros/bugs/compiler-nested-branch-alias.ts and compiler-part-or-whole.ts
    if (miss.isAmbiguous) continue;
    // repros/bugs/compiler-loop-later-alias.ts
    if (miss.isLate) continue;
    // A phi of a loop. Its scope and the one of the value both have the whole loop, so they merge.
    if (miss.isUnsorted) continue;
    check(false, `no range covers ${miss.effect.join(' ')} for ${miss.version}`);
  }
};
