// @mutant react-suspense-test-utils/src/ReactSuspenseTestUtils.js :: thrownValue.then(retry, retry); => thrownValue.then(retry);
// @mutant react-suspense-test-utils/src/ReactSuspenseTestUtils.js :: ReactSharedInternals.A = prevDispatcher; => void 0;
import ReactSharedInternals from '../../.source/commit-test/packages/react/src/ReactSharedInternalsClient.js';
import {waitForSuspense} from '../../.source/commit-test/packages/react-suspense-test-utils/src/ReactSuspenseTestUtils.js';

/**
 * `waitForSuspense` calls a function again after each thenable that it throws, with one cache for
 * all calls, until it returns or throws an error.
 */
type End = 'value' | 'error';

const limit = 6;
const internals: any = ReactSharedInternals;
let calls = 0;
let caches = 0;
let end: End | null = null;
let result = 'pending';
/** Settles the thenable that the last call threw. */
let settle: ((isRejected: boolean) => void) | null = null;
let problem = '';

const createEntry = () => {
  caches++;
  return {id: caches};
};
const read = () => {
  calls++;
  const cache = internals.A.getCacheForType(createEntry);
  if (cache.id !== 1 || internals.A.getOwner() !== null) problem = 'A call has another cache';
  if (end === 'value') return 'value';
  if (end === 'error') throw new Error('error');
  throw {
    then(resolve: () => void, reject?: () => void) {
      settle = isRejected => (isRejected ? reject?.() : resolve());
    },
  };
};
const before = internals.A;

export const start = () => {
  if (calls > 0) return;
  void waitForSuspense(read).then(
    value => {
      result = value as any;
    },
    error => {
      result = error.message;
    },
  );
};

/** The data arrives or fails, and the function may be done after that. */
export const answer = (isRejected: boolean, next: End | 'again') => {
  if (settle === null || calls > limit) return;
  const last = settle;
  settle = null;
  // The last call that the check allows ends it.
  end = next === 'again' ? (calls === limit ? 'value' : null) : next;
  last(isRejected);
};

/** A thenable that fails is no reason to give up. The next call tells what is wrong. */
export const callsAgain = () => calls === 0 || end !== null || settle !== null;

export const keepsTheDispatcher = () => problem === '' && internals.A === before;

export const hasTheResult = () => result === 'pending' || result === end;
