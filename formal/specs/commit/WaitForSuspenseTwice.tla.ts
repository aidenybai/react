// @mutant react-suspense-test-utils/src/ReactSuspenseTestUtils.js :: ReactSharedInternals.A = prevDispatcher; => void 0;
// @mutant react-suspense-test-utils/src/ReactSuspenseTestUtils.js :: cache.set(resourceType, entry); => void 0;
import ReactSharedInternals from '../../.source/commit-test/packages/react/src/ReactSharedInternalsClient.js';
import {waitForSuspense} from '../../.source/commit-test/packages/react-suspense-test-utils/src/ReactSuspenseTestUtils.js';

/**
 * Two calls of `waitForSuspense` at the same time, next to each other or the second one inside each
 * run of the first one's function. Each has a cache of its own, whichever data arrives first.
 */
type Name = 'first' | 'second';

const internals: any = ReactSharedInternals;
const before = internals.A;
/** How often each function has to wait. */
const waits = 2;
/** The key of the cache. */
const createEntry = () => ({});
const createCall = () => ({
  runs: 0,
  cache: null as object | null,
  result: 'pending',
  settle: null as (() => void) | null,
});
const calls = {first: createCall(), second: createCall()};
let hasStarted = false;
let problem = '';

const start = (name: Name, runInside: () => void) => {
  const call = calls[name];
  const read = () => {
    const readCache = () => internals.A.getCacheForType(createEntry);
    const cache = readCache();
    call.runs++;
    runInside();
    call.cache ??= cache;
    // A call inside this one gives the dispatcher back.
    if (cache !== call.cache || readCache() !== cache) problem = `${name} has another cache`;
    if (call.runs > waits) return name;
    throw {
      then(resolve: () => void) {
        call.settle = resolve;
      },
    };
  };
  void waitForSuspense(read).then(value => {
    call.result = value;
  });
};

export const begin = (isNested: boolean) => {
  if (hasStarted) return;
  hasStarted = true;
  const startSecond = () => {
    if (calls.second.runs === 0) start('second', () => {});
  };
  start('first', isNested ? startSecond : () => {});
  startSecond();
};

/** @fair */
export const answer = (name: Name) => {
  const {settle} = calls[name];
  calls[name].settle = null;
  settle?.();
};

export const keepsTheCachesApart = () =>
  problem === '' && (calls.first.cache === null || calls.first.cache !== calls.second.cache);

export const keepsTheDispatcher = () => internals.A === before;

export const hasItsOwnResult = () =>
  (['first', 'second'] as const).every(name => ['pending', name].includes(calls[name].result));

/** @eventuallyAlways */
export const finishes = () =>
  !hasStarted || (calls.first.runs === waits + 1 && calls.second.runs === waits + 1);
