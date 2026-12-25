// @mutant react-server/src/ReactFlightThenable.js :: if (previous === undefined) { => if (true) {
import {createRequest, Destination, pipe, React, world} from '../../src/flight-server.ts';

/**
 * A component that reads two promises with `use`, the second one only after the
 * first, and makes a new promise in each render for a third. It gets the value
 * or the reason of each, whatever settles first. No id is given twice.
 */
type Id = 1 | 2;
type Outcome = 'value' | 'error';
const {createElement, use, useId, useMemo} = React as any;
const ids: Array<Id> = [1, 2];
const settle: Partial<Record<Id, Record<Outcome, () => void>>> = {};
const promises = ids.map(id => {
  const promise = new Promise<string>((resolve, reject) => {
    settle[id] = {
      value: () => resolve(`value ${id}`),
      error: () => reject(new Error(`error ${id}`)),
    };
  });
  promise.catch(() => {});
  return promise;
});

let outcomes: Record<Id, 'pending' | Outcome> = {1: 'pending', 2: 'pending'};
let renders = 0;
let seenIds: Array<string> = [];
let errors: Array<string> = [];

const Reader = () => {
  renders++;
  seenIds = [...seenIds, useId(), useId()];
  const first = use(promises[0]);
  const second = use(promises[1]);
  const third = use(Promise.resolve('new'));
  return useMemo(() => `${first}, ${second}, ${third}`, []);
};
const destination = new Destination();
pipe(
  createRequest(createElement(Reader, null), {
    onError: (error: any) => {
      errors.push(error.message);
      return 'digest';
    },
  }),
  destination,
);

export const settles = (id: Id, outcome: Outcome) => {
  if (outcomes[id] !== 'pending') return;
  outcomes[id] = outcome;
  settle[id]?.[outcome]();
};
/** @fair */
export const run = () => {
  world.runMicrotasks();
  world.runTask();
};

const expected = () => {
  if (outcomes[1] === 'error') return 'error 1';
  if (outcomes[1] === 'value' && outcomes[2] === 'error') return 'error 2';
  return outcomes[1] === 'value' && outcomes[2] === 'value' ? 'value' : 'nothing';
};
export const readsWhatSettled = () => {
  if (!destination.isEnded) return errors.length === 0;
  return expected() === 'value'
    ? errors.length === 0 && destination.text === '0:"value 1, value 2, new"\n'
    : errors.join() === expected() && destination.text.startsWith('0:E');
};
export const idsAreUnique = () => new Set(seenIds).size === seenIds.length;
/** Once for the start, and once for each promise that it waits for. */
export const rendersOnlyWhenNeeded = () => renders <= 4;
const isDone = () => destination.isEnded;
/** @leadsTo isDone */
export const canFinish = () => expected() !== 'nothing';
