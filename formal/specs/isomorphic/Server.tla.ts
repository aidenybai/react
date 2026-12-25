// @mutant react/src/ReactLedgers.js :: return (entry       ) >>> 0; => return entry;
// @mutant react/src/ReactLedgers.js :: if (typeof entry === 'number' && isNaN(entry)) { => if (false) {
// @mutant react/src/ReactCacheClient.js :: ReactSharedInternals.H = null; => ;
// @mutant react/src/ReactCacheClient.js :: : dispatcher.cache; => : dispatcher.cache ?? ReactSharedInternals.C;
// @mutant react/src/ReactCacheServer.js :: : dispatcher.cacheSignal(); => : null;
import {check} from '../../src/World.ts';
import * as Ledgers from '../../.source/isomorphic-experimental/packages/react/src/ReactLedgers.js';
import * as Client from '../../.source/isomorphic-experimental/packages/react/src/ReactCacheClient.js';
import * as Server from '../../.source/isomorphic-experimental/packages/react/src/ReactCacheServer.js';
import InternalsServer from '../../.source/isomorphic-experimental/packages/react/src/ReactSharedInternalsServer.js';

type Renderer = 'none' | 'withoutCache' | 'withCache';
type Kind = 'bit' | 'mask' | 'min' | 'max' | 'set';
type Entry =
  | '0'
  | '-0'
  | '1'
  | '-1'
  | '1.5'
  | '2 ** 32 + 1'
  | 'NaN'
  | '"text"'
  | 'true'
  | 'null'
  | 'undefined'
  | '1n'
  | 'object'
  | 'function'
  | 'symbol'
  | 'global symbol';

const Internals = InternalsServer as any;
const values: Record<Entry, unknown> = {
  0: 0,
  '-0': -0,
  1: 1,
  '-1': -1,
  1.5: 1.5,
  '2 ** 32 + 1': 2 ** 32 + 1,
  NaN: NaN,
  '"text"': 'text',
  true: true,
  null: null,
  undefined: undefined,
  '1n': 1n,
  object: {},
  function: () => {},
  symbol: Symbol('local'),
  'global symbol': Symbol.for('global'),
};
const make = {
  bit: Ledgers.createBitLedger,
  mask: Ledgers.createMaskLedger,
  min: Ledgers.createMinLedger,
  max: Ledgers.createMaxLedger,
  set: Ledgers.createSetLedger,
} as any;

/** What a renderer gets for an entry, or `error`. */
const normalized = (kind: Kind, entry: unknown, hasRenderer: boolean) => {
  const got: Array<unknown> = [];
  const ledger = make[kind]();
  Internals.A = hasRenderer
    ? {
        addToLedger: (other: unknown, value: unknown) => {
          check(other === ledger, 'The ledger');
          got.push(value);
        },
      }
    : null;
  try {
    Ledgers.addToLedger(ledger, entry as never);
  } catch {
    return 'error';
  } finally {
    Internals.A = null;
  }
  check(got.length === (hasRenderer ? 1 : 0), 'One write');
  return hasRenderer ? got[0] : 'no renderer';
};

/** Entries that can't make a total that depends on the order of the writes. */
export const normalizesEntries = (kind: Exclude<Kind, 'min' | 'max'>, entry: Entry) => {
  // The types allow only numbers in a mask.
  if (kind === 'mask' && typeof values[entry] !== 'number') return;
  const value = values[entry];
  const result = normalized(kind, value, true);
  if (kind === 'bit') check(result === true, 'A bit has no value');
  if (kind === 'mask') {
    check(
      result === Number(BigInt.asUintN(32, BigInt(Math.trunc((value as number) || 0)))),
      'mask',
    );
  }
  if (kind === 'set') {
    const isBad = entry === 'object' || entry === 'function' || entry === 'symbol';
    check(isBad ? result === 'error' : Object.is(result, entry === '-0' ? 0 : value), 'set');
  }
  check(
    (normalized(kind, value, false) === 'error') === (result === 'error'),
    'Without a renderer',
  );
};

/** The least and the greatest entry are the same in every order. */
export const comparesInAnyOrder = (
  kind: 'min' | 'max',
  a: '0' | '-0' | '1' | '-1' | '1.5' | 'NaN',
  b: '0' | '-0' | '1' | '-1' | '1.5' | 'NaN',
) => {
  const x: any = normalized(kind, values[a], true);
  const y: any = normalized(kind, values[b], true);
  check((x === 'error') === (a === 'NaN') && (y === 'error') === (b === 'NaN'), 'NaN');
  if (x === 'error' || y === 'error') return;
  const pick = (left: number, right: number) =>
    (kind === 'min' ? right < left : right > left) ? right : left;
  check(Object.is(pick(x, y), pick(y, x)), 'The order matters');
  check(Object.is(x, values[a]) || a === '-0', 'It changes a number');
};

/** "Pass it to the client, where it resolves": a total has no value on the server. */
export const hidesTotals = (first: Kind, second: Kind) => {
  const ledgers = [make[first](), make[second]()];
  const input = {};
  const {data, ledgers: totals}: any = Ledgers.captureLedgers(input, ledgers as any);
  check(data.input === input && data.totals === totals && totals.length === 2, 'The capture');
  totals.forEach((total: any, index: number) => {
    check(total.type === ledgers[index], 'The ledger of a total');
    let isThrown = false;
    try {
      total.then(() => {});
    } catch {
      isThrown = true;
    }
    check(isThrown, 'A total can be read');
  });
};

/**
 * `cache` on the client uses the cache of the renderer that renders now, also
 * after an `await` of its, and else the one of the page. A renderer without a
 * cache runs the function. No hook of a component can run in the function.
 */
export const picksTheCache = (
  renderer: Renderer,
  context: Renderer,
  hasPage: boolean,
  isThrowing: boolean,
) => {
  const make = (name: string) => (fn: any, args: ArrayLike<unknown>) =>
    [name, fn(...Array.from(args))];
  const dispatcher = (kind: Renderer, name: string) =>
    kind === 'none' ? null : kind === 'withCache' ? {cache: make(name)} : {};
  const hooks = {};
  const error = {};
  Internals.H = hooks;
  Internals.A = dispatcher(renderer, 'renderer');
  Internals.asyncContext =
    context === 'none' ? null : {getDispatcher: () => dispatcher(context, 'context')};
  Internals.C = hasPage ? make('page') : null;
  let seen: unknown = 'nothing';
  let result: any;
  try {
    result = (Client.cache as any)((a: number, b: number) => {
      seen = Internals.H;
      if (isThrowing) throw error;
      return a + b;
    })(1, 2);
  } catch (thrown) {
    result = thrown;
  }
  const isBack = Internals.H === hooks;
  Internals.H = Internals.A = Internals.asyncContext = Internals.C = null;
  const current = renderer !== 'none' ? renderer : context;
  const name = renderer !== 'none' ? 'renderer' : context !== 'none' ? 'context' : 'page';
  const isCached = current === 'withCache' || (current === 'none' && hasPage);
  check(isBack, 'The hooks of the component are back');
  check(seen === (isCached ? null : hooks), 'Hooks in a cached function');
  if (isThrowing) check(result === error, 'The error');
  else if (isCached) check(result[0] === name && result[1] === 3, `The cache of the ${name}`);
  else check(result === 3, 'The function runs');
};

export const givesTheSignal = (renderer: Renderer) => {
  const signal = {};
  Internals.A =
    renderer === 'none' ? null : renderer === 'withCache' ? {cacheSignal: () => signal} : {};
  const result: unknown = Server.cacheSignal();
  const plain = renderer === 'withCache' ? 3 : (Server.cache as any)((a: number) => a + 2)(1);
  Internals.A = null;
  check(result === (renderer === 'withCache' ? signal : null), 'cacheSignal');
  check(plain === 3, 'Without a cache the function runs');
};
