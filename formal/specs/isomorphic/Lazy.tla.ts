// @mutant react/src/ReactLazy.js :: const thenable = ctor(); => payload._status = Rejected; const thenable = ctor();
// @mutant react/src/ReactLazy.js :: rejected._status = Rejected; => rejected._status = Resolved;
// @mutant react/src/ReactLazy.js :: resolved._status = Resolved; => resolved._status = Pending;
import {lazy} from '../../.source/client/packages/react/src/ReactLazy.js';

type Outcome = 'pending' | 'resolved' | 'rejected';
type Settled = 'resolved' | 'rejected';

const component = () => null;
const reason = new Error('The module has an error');
let resolve: (module: any) => void = () => {};
let reject: (reason: unknown) => void = () => {};
let next: Outcome | 'throws' = 'pending';
let thenable: object | null = null;
let settled = false;
let loads = 0;
let failed = 0;
let answer = 'nothing';

const settleWith = (outcome: Settled) => {
  if (outcome === 'resolved') resolve({default: component});
  else reject(reason);
};

const type: any = lazy((() => {
  if (next === 'throws') {
    failed++;
    throw new Error('load throws');
  }
  loads++;
  const outcome = next;
  thenable = {
    then(onResolve: any, onReject: any) {
      resolve = onResolve;
      reject = onReject;
      if (outcome !== 'pending') {
        settled = true;
        settleWith(outcome);
      }
    },
  };
  return thenable;
}) as any);

export const render = (outcome: Outcome | 'throws') => {
  if (outcome === 'throws' && failed === 2) return;
  next = outcome;
  try {
    answer = type._init(type._payload) === component ? 'resolved' : 'wrong';
  } catch (thrown) {
    if (thrown === thenable) answer = 'pending';
    else if (thrown === reason) answer = 'rejected';
    else answer = 'failed';
  }
  next = 'pending';
};

export const settle = (outcome: Settled) => {
  if (thenable === null || settled) return;
  settled = true;
  settleWith(outcome);
};

/** A thenable that isn't a promise may call both callbacks. The first call counts. */
export const settleAgain = (outcome: Settled) => {
  if (settled) settleWith(outcome);
};

const statuses: Record<number, string> = {[-1]: 'new', 0: 'pending', 1: 'resolved', 2: 'rejected'};

/** @refines ./Lazy.tla */
export const refinesLazy = () => ({
  status: statuses[type._payload._status],
  loads,
  failed,
  answer,
});
