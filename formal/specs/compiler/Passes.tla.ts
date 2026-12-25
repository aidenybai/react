// @mutant babel-plugin-react-compiler/src/Optimization/ConstantPropagation.js :: const targetBlockId = testValue.value ? => const targetBlockId = !testValue.value ?
// @mutant babel-plugin-react-compiler/src/Optimization/DeadCodeElimination.js :: return !state.isIdUsed(value.lvalue.place.identifier); => return true;
import enterSSA from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/SSA/EnterSSA.js';
import {eliminateRedundantPhi} from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/SSA/EliminateRedundantPhi.js';
import {constantPropagation} from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/Optimization/ConstantPropagation.js';
import {deadCodeElimination} from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/Optimization/DeadCodeElimination.js';
import {check} from '../../src/World.ts';
import {byVariable, byVersion, interpret, lower, type Statement, type Value} from './hir.ts';

const passes: ReadonlyArray<readonly [string, (fn: any) => void]> = [
  ['enterSSA', enterSSA as any],
  ['eliminateRedundantPhi', eliminateRedundantPhi as any],
  ['constantPropagation', constantPropagation as any],
  ['deadCodeElimination', deadCodeElimination as any],
];

const choices: ReadonlyArray<ReadonlyArray<boolean>> = [[], [true], [false, true], [true, true]];

const getVersions = (fn: any): Array<number> =>
  [...fn.body.blocks.values()].flatMap((block: any) => [
    ...[...block.phis].map((phi: any) => phi.place.identifier.id),
    ...block.instructions.flatMap(({lvalue, value}: any) => [
      lvalue.identifier.id,
      ...(value.kind === 'StoreLocal' ? [value.lvalue.place.identifier.id] : []),
    ]),
  ]);

// The compiler counts its types, so each run leaves another state. One run is enough for a check.
let isDone = false;

/** Each pass keeps what the function does, for a variable with versions and for the printed code. */
const keepsBehavior = (statements: ReadonlyArray<Statement>) => {
  if (isDone) return;
  isDone = true;
  const fn = lower(statements);
  const expected = choices.map(own => interpret(fn, byVariable, own).join());
  for (const [name, pass] of passes) {
    pass(fn);
    const versions = getVersions(fn);
    check(
      new Set(versions).size === versions.length,
      `${name} leaves one assignment for each version`,
    );
    for (const getKey of [byVersion, byVariable]) {
      check(
        choices.every((own, index) => interpret(fn, getKey, own).join() === expected[index]),
        `${name} keeps what the function does`,
      );
    }
  }
};

const values: Record<string, Value> = {one: 1, x: 'x', next: ['+', 'x', 1], y: 'y', unknown: '?'};

export const branchKeepsBehavior = (
  test: 'one' | 'x' | 'unknown',
  consequent: 'one' | 'next' | 'unknown',
  alternate: 'none' | 'one' | 'next',
  after: 'x' | 'next',
) =>
  keepsBehavior([
    ['set', 'y', 1],
    [
      'if',
      values[test],
      [['set', 'x', values[consequent]]],
      alternate === 'none'
        ? []
        : [
            ['set', 'x', values[alternate]],
            ['use', 'y'],
          ],
    ],
    ['set', 'y', values[after]],
    ['use', 'y'],
  ]);

export const loopKeepsBehavior = (
  test: 'x' | 'y' | 'unknown',
  start: 'one' | 'unknown',
  body: 'next' | 'y' | 'unknown',
  inside: 'none' | 'branch' | 'loop',
) => {
  const own: Statement = ['set', 'x', values[body]];
  keepsBehavior([
    ['set', 'x', values[start]],
    [
      'while',
      values[test],
      [
        ['use', 'x'],
        inside === 'none' ? own : ([inside === 'branch' ? 'if' : 'while', '?', [own], []] as any),
        ['set', 'y', 0],
      ],
    ],
    ['use', 'y'],
  ]);
};
