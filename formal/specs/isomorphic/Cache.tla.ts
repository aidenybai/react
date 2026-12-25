// @mutant shared/ReactCacheNode.js :: if (node.s === ERRORED && node.v === error) { => if (false) {
// @mutant shared/ReactCacheNode.js :: return node !== undefined && node.s !== UNTERMINATED ? node : undefined; => return node;
// @mutant shared/ReactCacheNode.js :: node.s = TERMINATED; => node.s = args === undefined ? TERMINATED : UNTERMINATED;
import {check} from '../../src/World.ts';
import {cache} from '../../.source/isomorphic-experimental/packages/react/src/ReactCacheServer.js';
import Internals from '../../.source/isomorphic-experimental/packages/react/src/ReactSharedInternalsServer.js';
import * as Trie from '../../.source/isomorphic-experimental/packages/shared/ReactCacheNode.js';

type Kind = 'value' | 'error' | 'suspends';

const limit = 2;
const object = {};
/** Lists that share prefixes, and objects, which have a trie of their own. */
const lists: Array<Array<unknown>> = [[], [1], [object], [1, object], [object, 1], ['1'], [NaN]];

/** What the function returns or throws. `then` keeps the callbacks for `settle`. */
class Result {
  readonly kind: Kind;
  readonly run: number;
  readonly callbacks: Array<() => void> = [];
  then: ((resolve: () => void, reject: () => void) => void) | undefined;

  constructor(kind: Kind, run: number) {
    this.kind = kind;
    this.run = run;
    // A returned promise is a value like others.
    if (kind !== 'error') this.then = resolve => void this.callbacks.push(resolve);
  }
}

const storage: WeakMap<object, any> = new WeakMap();
const runs = lists.map(() => 0);
const expired = lists.map(() => 0);
let answer: Result | null = null;
let kind: Kind = 'value';
let calls = 0;

const compute = (...args: Array<unknown>) => {
  const index = lists.findIndex(
    list =>
      list.length === args.length && list.every((item, place) => Object.is(item, args[place])),
  );
  const result = new Result(kind, ++runs[index]);
  if (kind === 'value') return result;
  throw result;
};
const cached: (...args: Array<unknown>) => unknown = cache(compute as any) as any;

/** As the dispatchers of Fizz and Flight do. */
(Internals as any).A = {
  cache: (fn: any, args: any) => {
    const node = Trie.getCacheNode(storage, fn, args);
    if (node.s !== Trie.UNTERMINATED) return Trie.readCacheEntry(node);
    try {
      return Trie.cacheValue(node, fn.apply(null, args));
    } catch (error) {
      Trie.cacheError(node, error);
      throw error;
    }
  },
};

const entry = (index: number): Result | null => {
  const node = Trie.findCacheEntry(storage, compute, lists[index]);
  if (node === undefined) return null;
  check(node.s !== Trie.UNTERMINATED, 'A list has an entry because a longer one does');
  return node.v as Result;
};

export const call = (index: 0 | 1 | 2 | 3 | 4 | 5 | 6, next: Kind) => {
  if (entry(index) === null && calls++ === limit) {
    calls = limit;
    return;
  }
  kind = next;
  try {
    answer = cached(...lists[index]) as Result;
  } catch (thrown) {
    answer = thrown as Result;
  }
  kind = 'value';
};

export const settle = (index: 0 | 1 | 2 | 3 | 4 | 5 | 6) => {
  const result = entry(index);
  if (result === null || result.kind !== 'suspends') return;
  expired[index]++;
  for (const callback of result.callbacks) callback();
};

const show = (result: Result | null) =>
  result === null ? {kind: 'none', run: 0} : {kind: result.kind, run: result.run};

const all = <A>(get: (index: number) => A) => ({
  0: get(0),
  1: get(1),
  2: get(2),
  3: get(3),
  4: get(4),
  5: get(5),
  6: get(6),
});

/** @refines ./Cache.tla */
export const refinesCache = () => ({
  entry: all(index => show(entry(index))),
  runs: all(index => runs[index]),
  expired: all(index => expired[index]),
  answer: show(answer),
});
