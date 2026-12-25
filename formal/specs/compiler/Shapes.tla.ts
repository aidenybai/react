// @heap 7500
// @timeout 900
// @mutant babel-plugin-react-compiler/src/HIR/ObjectShape.js :: 'push', => 'concat',
// @mutant babel-plugin-react-compiler/src/HIR/Globals.js :: 'of', => 'isArray',
// @mutant babel-plugin-react-compiler/src/HIR/Globals.js :: Effect.ConditionallyMutateIterator, => Effect.Read,
import {read} from '../../src/compiler-program.ts';
import {
  DEFAULT_GLOBALS,
  DEFAULT_SHAPES,
} from '../../.source/compiler-program/compiler/packages/babel-plugin-react-compiler/src/HIR/Globals.js';
import {check} from '../../src/World.ts';
import {makeWalk} from './walk.ts';

/**
 * React Compiler has a table of the functions of JavaScript: what a call changes, and what its result has
 * inside. Each entry is right when the real function does no more than that.
 */

// `Globals.js` needs this one to be there first.
void read;

type Effect = 'read' | 'capture' | 'store' | 'mutate?' | 'mutate-iterator?' | 'freeze';
interface Signature {
  readonly positionalParams: ReadonlyArray<Effect>;
  readonly restParam: Effect | null;
  readonly calleeEffect: Effect;
  readonly returnType: {readonly kind: string; readonly shapeId?: string};
}

const getShape = (type: any): any => (DEFAULT_SHAPES as any).get(type.shapeId);
const getSignature = (type: any): Signature => getShape(type).functionType;

/** The objects in a value. */
const getInside = (value: unknown): ReadonlySet<unknown> => {
  const seen = new Set<unknown>();
  const queue = [value];
  for (const own of queue) {
    if (typeof own !== 'object' || own === null || seen.has(own)) continue;
    seen.add(own);
    if (own instanceof Map) queue.push(...own.keys(), ...own.values());
    else if (own instanceof Set) queue.push(...own.values());
    else queue.push(...Object.values(own));
  }
  return seen;
};
const show = (value: unknown): string =>
  JSON.stringify(value instanceof Map || value instanceof Set ? [...value] : value) ?? 'undefined';

/** What the function of a call gets. */
let given: Array<unknown> = [];
const callback = (own: unknown) => {
  given.push(own);
  return true;
};
const two = {n: 2};
const getArguments: Readonly<Record<string, () => Array<unknown>>> = {
  at: () => [0],
  concat: () => [[two]],
  difference: () => [new Set([two])],
  isSubsetOf: () => [new Set([two])],
  isSupersetOf: () => [new Set([two])],
  join: () => ['-'],
  slice: () => [0],
  union: () => [new Set([two])],
};
const withCallback = ['every', 'filter', 'find', 'findIndex', 'flatMap', 'forEach', 'map', 'some'];

/** Calls the function and compares with what the entry says. */
const checkCall = (
  name: string,
  type: unknown,
  run: (...args: Array<any>) => unknown,
  receiver: unknown,
  args: ReadonlyArray<unknown>,
) => {
  const {positionalParams, restParam, calleeEffect, returnType} = getSignature(type);
  const values = [receiver, ...args];
  const effects = [calleeEffect, ...args.map((_, index) => positionalParams[index] ?? restParam)];
  const before = values.map(show);
  const inside = values.map(getInside);
  given = [];
  let result = run.apply(receiver, [...args]);
  // An iterator gives what is in the object.
  if (typeof (result as any)?.next === 'function') result = [...(result as any)];
  const reached = getInside(result);
  values.forEach((value, index) => {
    const effect = effects[index];
    const part = index === 0 ? 'its object' : `argument ${index}`;
    check(show(value) === before[index] || effect === 'store', `${name} changes ${part}`);
    const isShared = [...inside[index]].some(own => reached.has(own));
    check(!isShared || effect !== 'read', `the result of ${name} has something of ${part}`);
    const isGiven = given.some(own => inside[index].has(own));
    check(!isGiven || effect === 'mutate?', `${name} gives ${part} to its function`);
  });
  const isObject = typeof result === 'object' && result !== null;
  check(returnType.kind !== 'Primitive' || !isObject, `${name} gives a primitive`);
  const {shapeId} = returnType;
  check(shapeId !== 'BuiltInArray' || Array.isArray(result), `${name} gives an array`);
  check(shapeId !== 'BuiltInSet' || result instanceof Set, `${name} gives a set`);
  check(shapeId !== 'BuiltInMap' || result instanceof Map, `${name} gives a map`);
};

const makeOf: Readonly<Record<string, () => object>> = {
  BuiltInArray: () => [{n: 1}, {n: 3}],
  BuiltInSet: () => new Set([{n: 1}]),
  BuiltInMap: () => new Map([['own', {n: 1}]]),
};
/** Every method of the objects that the compiler knows. */
const checkMethod = (shape: string, name: string, type: any) => {
  const receiver: any = makeOf[shape]();
  // The table has `symmetricalDifference`, and no object does.
  if (receiver[name] === undefined) return;
  if (type.kind === 'Primitive') {
    check(typeof receiver[name] === 'number', `${name} is a number`);
    return;
  }
  const args = withCallback.includes(name)
    ? [callback]
    : getArguments[name]?.() ??
      (shape === 'BuiltInMap' ? (name === 'set' ? ['two', two] : ['own']) : [two]);
  checkCall(`${shape}.${name}`, type, receiver[name], receiver, args);
};

const getGlobal = (name: string, method: string): unknown =>
  getShape((DEFAULT_GLOBALS as any).get(name)).properties.get(method);
// Without repros/bugs/compiler-array-of-item.ts and compiler-array-from-callback.ts: the arguments of
// `Array.of` are numbers here, and `Array.from` has no function.
const statics: ReadonlyArray<readonly [string, string, Function, ReadonlyArray<unknown>]> = [
  ['Object', 'keys', Object.keys, [{two}]],
  ['Object', 'values', Object.values, [{two}]],
  ['Object', 'entries', Object.entries, [{two}]],
  ['Object', 'fromEntries', Object.fromEntries, [[['two', two]]]],
  ['Array', 'isArray', Array.isArray, [[two]]],
  ['Array', 'of', Array.of, [1, 2]],
  ['Array', 'from', Array.from, [[two]]],
  ['Math', 'max', Math.max, [1, 2]],
  ['Math', 'min', Math.min, [1, 2]],
  ['Math', 'floor', Math.floor, [1]],
];

const walk = makeWalk([
  ...Object.keys(makeOf).flatMap(shape =>
    [...(DEFAULT_SHAPES as any).get(shape).properties].map(
      ([name, type]: [string, unknown]) =>
        () =>
          checkMethod(shape, name, type),
    ),
  ),
  ...statics.map(([name, method, run, args]) => () => {
    checkCall(`${name}.${method}`, getGlobal(name, method), run as any, undefined, args);
  }),
]);
export const callTheNext = (_: 1) => walk.step();
/** A call changes, keeps and gives no more than its entry says. */
export const doesNoMore = () => walk.getProblem() === '';
