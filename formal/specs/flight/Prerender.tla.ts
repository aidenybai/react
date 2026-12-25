// @mutant react-server/src/ReactFlightServer.js :: // leaving the reference unfulfilled. => emitErrorChunk(request, task.id, '', null, false, null);
import {abort, createRequest, Destination, pipe, world} from '../../src/flight-server.ts';

/**
 * `prerender` of a model with two promises, in every order of their settling, of
 * the tasks and of an abort. It is ready once, when nothing is left to do. What
 * an abort interrupts has no row and no error, so that a later render can fill
 * it in; what was rendered before the abort is there.
 */
type Id = 1 | 2;
type Outcome = 'value' | 'error';
const ids: Array<Id> = [1, 2];
const settle: Partial<Record<Id, Record<Outcome, () => void>>> = {};
const create = (id: Id): Promise<unknown> => {
  const promise = new Promise((resolve, reject) => {
    settle[id] = {value: () => resolve({id}), error: () => reject(new Error('rejected'))};
  });
  promise.catch(() => {});
  return promise;
};

let promises: Record<Id, 'pending' | Outcome> = {1: 'pending', 2: 'pending'};
/** Which promises had settled at the abort. */
let settledAtAbort: null | Array<Id> = null;
let ready = 0;
let fatal = 0;
let errors = 0;
const destination = new Destination();
const request = createRequest(
  {first: create(1), second: create(2)},
  {
    onError: () => {
      errors++;
      return 'digest';
    },
    onFatalError: () => fatal++,
    onAllReady: () => {
      ready++;
      pipe(request, destination);
    },
  },
);

export const settles = (id: Id, outcome: Outcome) => {
  if (promises[id] !== 'pending') return;
  promises[id] = outcome;
  settle[id]?.[outcome]();
};
export const aborts = () => {
  if (settledAtAbort !== null || ready > 0) return;
  settledAtAbort = ids.filter(id => promises[id] !== 'pending');
  world.event(() => abort(request, new Error('aborted')));
};
/** @fair */
export const run = () => {
  world.runMicrotasks();
  world.runTask();
};

const lines = () => destination.text.split('\n').filter(line => line !== '');
const row = (id: number) => lines().filter(line => line.startsWith(`${id}:`));
export const readyOnce = () => ready <= 1 && fatal === 0 && destination.isEnded === (ready === 1);
export const rowsAreTheSettledPromises = () =>
  ids.every(id => {
    const [text, ...others] = row(id);
    if (others.length > 0) return false;
    if (text === undefined)
      // The model can be halted before its first row, and then no row has a meaning.
      return ready === 0 || settledAtAbort !== null;
    return promises[id] === 'error' ? text.startsWith(`${id}:E`) : text === `${id}:{"id":${id}}`;
  });
export const onlyRejectionsAreErrors = () =>
  errors <= ids.filter(id => promises[id] === 'error').length;
const isDone = () => ready === 1;
/** @leadsTo isDone */
export const hasNothingToWaitFor = () =>
  settledAtAbort !== null || ids.every(id => promises[id] !== 'pending');
