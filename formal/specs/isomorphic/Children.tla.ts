// @mutant react/src/ReactChildren.js :: '=': '=0', => '=': '=',
// @mutant react/src/ReactChildren.js :: return '$' + escapedString; => return escapedString;
// @mutant react/src/ReactChildren.js :: nameSoFar === '' ? SEPARATOR : nameSoFar + SUBSEPARATOR; => SEPARATOR;
// @mutant react/src/ReactChildren.js :: return text.replace(userProvidedKeyEscapeRegex, '$&/'); => return text;
// @mutant react/src/ReactChildren.js :: if (type === 'undefined' || type === 'boolean') { => if (type === 'undefined') {
// @mutant react/src/ReactChildren.js :: fulfilledThenable.status = 'fulfilled'; => fulfilledThenable.status = 'done';
import './ConsoleHost.ts';
import {check} from '../../src/World.ts';
import * as Children from '../../.source/client/packages/react/src/ReactChildren.js';
import {lazy} from '../../.source/client/packages/react/src/ReactLazy.js';
import {createElement} from '../../.source/client/packages/react/src/jsx/ReactJSXElement.js';

/** An element is named by its key. `none` has no key, `$1` one that looks like an index. */
type Name = 'none' | '1' | '$1' | 'a' | 'a:1' | 'a=21' | 'a=021' | 'a/' | 'a//';
type Leaf = Name | 'text' | 'zero' | 'null' | 'undefined' | 'true' | 'false';
/** Enough to tell the ways of escaping apart in lists of four. */
type Escaped = 'none' | '1' | '$1' | 'a:1' | 'a=21' | 'a//';
type Few = 'none' | '1' | 'a:1';
type Shape = 'array' | 'set' | 'generator' | 'thenable' | 'lazy';

const names: ReadonlyArray<string> = ['none', '1', '$1', 'a', 'a:1', 'a=21', 'a=021', 'a/', 'a//'];
const {count, map, toArray, only} = Children as any;
const forEach = (Children as any).forEach;

console.error = () => {};
console.warn = () => {};

const leaf = (kind: Leaf): any => {
  if (names.includes(kind)) return createElement('i', kind === 'none' ? null : {key: kind});
  if (kind === 'text') return 'text';
  if (kind === 'zero') return 0;
  if (kind === 'undefined') return undefined;
  return kind === 'null' ? null : kind === 'true';
};

const settled = (value: unknown) => ({
  then(resolve: (value: unknown) => void) {
    resolve(value);
  },
});

/** The same children in another form that the types allow. */
const wrap = (shape: Shape, items: ReadonlyArray<unknown>): any => {
  if (shape === 'array') return items;
  if (shape === 'set') return {[Symbol.iterator]: () => items[Symbol.iterator]()};
  if (shape === 'generator') {
    return (function* () {
      yield* items;
    })();
  }
  if (shape === 'thenable') return settled(items);
  return lazy(() => settled({default: items}) as any);
};

const isEmpty = (child: unknown) => child == null || typeof child === 'boolean';
const keysOf = (children: any): Array<string | null> =>
  toArray(children).map((child: any) => child?.key ?? null);
const isUnique = (keys: ReadonlyArray<unknown>) => new Set(keys).size === keys.length;
const same = (a: ReadonlyArray<unknown>, b: ReadonlyArray<unknown>) =>
  a.length === b.length && a.every((item, index) => Object.is(item, b[index]));

/** A slash in a key from the callback is not the slash between two keys. */
export const escapesSlashes = (inList: 'x' | 'x/.1', alone: 'x' | '.0/.$x') => {
  let calls = 0;
  const element = (key: string) => createElement('b', {key});
  const [first, second]: Array<any> = map(['text', 'text'], () =>
    calls++ === 0 ? [element(inList)] : element(alone),
  );
  check(first.key !== second.key, `Keys collide: ${first.key}`);
};

/** "Empty nodes, strings, numbers, and elements count as individual nodes. Arrays don't." */
export const visitsEachLeafOnce = (
  shape: Shape,
  inner: 'array' | 'generator' | 'lazy',
  a: 'none' | 'a' | 'true',
  b: 'text' | 'null',
) => {
  const leaves = [leaf(a), leaf(b), 'last'];
  const make = () => wrap(shape, [leaves[0], wrap(inner, [leaves[1]]), leaves[2]]);
  const expected = leaves.map(child => (isEmpty(child) ? null : child));
  check(count(make()) === 3, 'count');
  const context = {};
  const seen: Array<unknown> = [];
  const places: Array<number> = [];
  const returned = forEach(
    make(),
    function (this: unknown, child: unknown, index: number) {
      check(this === context, 'The context is `this`');
      seen.push(child);
      places.push(index);
    },
    context,
  );
  check(returned === undefined && same(seen, expected), 'forEach visits each leaf in order');
  check(same(places, [0, 1, 2]), 'The indexes go up');
  const mapped = map(make(), (child: unknown, index: number) =>
    child === null ? null : `${index}`,
  );
  check(
    same(
      mapped,
      ['0', '1', '2'].filter((_, index) => expected[index] !== null),
    ),
    'map drops empty results and nothing else',
  );
};

/** "Empty nodes will be omitted in the returned array", and elements only change their keys. */
export const toArrayKeepsNodes = (shape: 'array' | 'set' | 'lazy', a: Leaf, b: 'none' | 'null') => {
  const leaves = [leaf(a), leaf(b)];
  const array = toArray(wrap(shape, [leaves[0], [leaves[1]]]));
  const rest = leaves.filter(child => !isEmpty(child));
  check(array.length === rest.length, 'Only empty nodes go');
  array.forEach((child: any, index: number) => {
    const before = rest[index];
    if (typeof before === 'object') {
      check(child.type === before.type && child.props === before.props, 'The same element');
      check(typeof child.key === 'string', 'Each element has a key');
    } else check(child === before, 'The same node');
  });
};

/** The keys of the result are unique when the ones in each list are. */
export const givesUniqueKeys = (a: Escaped, b: 'none' | '1', c: Escaped, d: 'none' | 'a:1') => {
  if ((a === b && a !== 'none') || (c === d && c !== 'none')) return;
  const keys = keysOf([leaf(a), leaf(b), [leaf(c), leaf(d)], [[leaf(c)], leaf(d)]]);
  check(keys.length === 6 && isUnique(keys), `Keys collide: ${keys.join(' ')}`);
};

/** A keyed child keeps its key when it moves, and others when a list next to them grows. */
export const keepsKeys = (a: Exclude<Name, 'none'>, b: Few, c: Few) => {
  if (a === b || a === c) return;
  const [first] = keysOf([leaf(a)]);
  check(keysOf([leaf(b), leaf(c), leaf(a)])[2] === first, 'The key depends on the place');
  check(keysOf(leaf(a))[0] === first, 'An only child has the key that it has in a list');
  const short = keysOf([[leaf(b)], [leaf(c)]]);
  const long = keysOf([[leaf(b), leaf(a)], [leaf(c)]]);
  check(short[0] === long[0] && short[1] === long[2], 'A list changes the keys of its neighbour');
};

/** An iterable, a promise or a lazy node gives the keys that the array in it gives. */
export const looksThroughWrappers = (shape: Shape, a: Name, b: 'none' | 'a:1') => {
  const items = () => [leaf(a), leaf(b)];
  check(same(keysOf(wrap(shape, items())), keysOf(items())), 'Outermost');
  check(same(keysOf([0, wrap(shape, items())]), keysOf([0, items()])), 'In a list');
};

/**
 * "If you return an element or an array of elements with keys, the keys will be
 * combined". Keys that start with a dot, which `toArray` makes, can collide:
 * repros/bugs/isomorphic-children-key-collision.ts.
 */
export const mapsToUniqueKeys = (a: Escaped, b: 'none' | '1', c: Escaped, d: 'none' | 'a:1') => {
  if ((a === b && a !== 'none') || (c === d && c !== 'none')) return;
  let calls = 0;
  const result: Array<any> = map([leaf(a), leaf(b)], () =>
    calls++ === 0 ? [leaf(c), [leaf(d), leaf(c)]] : leaf(c),
  );
  const keys = result.map(child => child.key);
  check(keys.length === 4 && isUnique(keys), `Keys collide: ${keys.join(' ')}`);
};

/** `map` gives each child the same key in the next render, also after a move. */
export const mapKeepsKeys = (a: Exclude<Name, 'none'>, b: Few, c: Few) => {
  if (a === b) return;
  const wrapEach = (children: any) =>
    map(children, (child: any) => createElement('b', c === 'none' ? null : {key: c}, child));
  check(
    wrapEach([leaf(a), leaf(b)])[0].key === wrapEach([leaf(b), leaf(a)])[1].key,
    'The key depends on the place',
  );
};

/** `null` and `undefined` come back from `map`. The others see an empty list. */
export const acceptsNothing = (children: null | undefined) => {
  const fail = () => check(false, 'The callback runs');
  check(map(children, fail) === children, 'map');
  forEach(children, fail);
  check(count(children) === 0 && toArray(children).length === 0, 'count and toArray');
};

export const onlyTakesOneElement = (kind: Leaf, isInArray: boolean) => {
  const child = isInArray ? [leaf(kind)] : leaf(kind);
  let result: unknown = 'thrown';
  try {
    result = only(child);
  } catch {}
  check(result === (!isInArray && names.includes(kind) ? child : 'thrown'), 'only');
};

/** A promise that isn't settled suspends, and doesn't when React tries again. */
export const suspends = (outcome: 'resolves' | 'rejects', kind: Name) => {
  const callbacks: Array<Record<typeof outcome, (value: unknown) => void>> = [];
  const promise = {
    then(resolves: (value: unknown) => void, rejects: (reason: unknown) => void) {
      callbacks.push({resolves, rejects});
    },
  };
  const attempt = () => {
    try {
      return toArray([promise]);
    } catch (thrown) {
      return thrown;
    }
  };
  check(attempt() === promise && attempt() === promise, 'It suspends with the promise');
  const reason = {};
  const value = outcome === 'resolves' ? [leaf(kind)] : reason;
  for (const callback of callbacks) callback[outcome](value);
  const result: any = attempt();
  if (outcome === 'rejects') check(result === reason, 'It throws the reason');
  else check(result.length === 1 && result[0].key === keysOf([[leaf(kind)]])[0], 'The value');
};

export const rejectsObjects = (kind: 'object' | 'nested') => {
  let message = '';
  try {
    count([kind === 'object' ? {a: 1, b: 2} : [[{a: 1, b: 2}]]]);
  } catch (error: any) {
    message = error.message;
  }
  check(message.startsWith('Objects are not valid as a React child (found: '), message);
  check(message.includes('object with keys {a, b}'), message);
};
