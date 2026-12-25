// @mutant react-compiler-runtime/src/index.js :: if (depth > depthLimit) { => if (depth >= depthLimit) {
// @mutant react-compiler-runtime/src/index.js :: } else if (oldValue.length !== newValue.length) { => } else if (false) {
// @mutant react-compiler-runtime/src/index.js :: for (let ii = 0; ii < $.length; ii++) { => for (let ii = 1; ii < $.length; ii++) {
import * as React from '../../.source/compiler/packages/react/src/ReactClient.js';
import {
  $reset,
  $structuralCheck,
} from '../../.source/compiler/compiler/packages/react-compiler-runtime/src/index.js';
import {check} from '../../src/World.ts';

const EMPTY = Symbol.for('react.memo_cache_sentinel');

export const resetEmptiesTheCache = (size: 0 | 1 | 3) => {
  const cache: Array<unknown> = Array.from({length: size}, (_, index) => index);
  ($reset as any)(cache);
  check(cache.length === size && cache.every(own => own === EMPTY), 'each slot is empty');
};

const element = (props: object) => (React as any).createElement('p', props);
const same = {deep: {deeper: {deepest: 1}}};
/** Two values, and the path of each difference that a check has to report. */
const cases: ReadonlyArray<readonly [unknown, unknown, ReadonlyArray<string>]> = [
  [1, 1, []],
  [1, 2, ['']],
  [1, '1', ['']],
  [NaN, NaN, []],
  [NaN, 1, ['']],
  [null, {}, ['']],
  [{}, null, ['']],
  [null, undefined, ['']],
  [{a: 1, b: 2}, {a: 1, b: 3}, ['.b']],
  [{a: 1}, {a: 1, b: undefined}, ['']],
  [{a: 1, b: undefined}, {a: 1}, ['']],
  [[1, 2], [1, 2], []],
  [[1, 2], [1, 3], ['[1]']],
  [[1], [1, 2], ['']],
  [[1], {0: 1}, ['']],
  [new Map([['k', 1]]), new Map([['k', 2]]), ['.get(k)']],
  [new Map([['k', 1]]), new Map([['j', 1]]), ['']],
  [new Map(), {}, ['']],
  [new Set([1]), new Set([1]), []],
  [new Set([1]), new Set([2]), ['']],
  [new Set(), new Map(), ['']],
  [element({id: 1}), element({id: 1}), []],
  [element({id: 1}), element({id: 2}), ['[props of ].id']],
  [() => 1, () => 2, []],
  [{a: {b: 1}}, {a: {b: 2}}, ['.a.b']],
  // It stops after two levels.
  [{a: {b: {c: 1}}}, {a: {b: {c: 2}}}, []],
  [same, same, []],
];

let messages: Array<string> = [];
globalThis.console = {error: (message: string) => messages.push(message)} as any;

let isDone = false;
/** It remembers each message, and so a check runs it only once. */
export const structuralCheckReportsTheDifference = (
  tens: 0 | 1 | 2,
  ones: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9,
) => {
  const own = cases[tens * 10 + ones];
  if (isDone || own === undefined) return;
  isDone = true;
  messages = [];
  const run = () =>
    ($structuralCheck as any)(own[0], own[1], 'value', 'Component', 'cached', '(1:2)');
  run();
  const count = messages.length;
  run();
  check(messages.length === count, 'the same difference is reported once');
  const paths = messages.map(message => message.split('] value')[1].split(' changed from ')[0]);
  check(paths.length === own[2].length, 'the number of differences');
  check(
    paths.every((path, index) => path === own[2][index]),
    'the path of each difference',
  );
};
