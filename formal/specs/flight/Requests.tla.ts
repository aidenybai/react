// @mutant react-server/src/flight/ReactFlightAsyncDispatcher.js :: cache.set(resourceType, entry); => ;
// @mutant react-server/src/ReactFlightServer.js :: if (request.status < ABORTING) { => if (false) {
import {createRequest, Destination, pipe, React, world} from '../../src/flight-server.ts';

/**
 * Two requests at once, whose components wait and go on in any order. `cache`
 * calls its function once for each argument in a request, and never gives the
 * result of the other request. `cacheSignal` is aborted when the request ends.
 */
type User = 'Ada' | 'Bob';
const {cache, cacheSignal, createElement} = React as any;
const users: Array<User> = ['Ada', 'Bob'];

let calls: Array<string> = [];
const load = cache((key: string) => {
  calls.push(key);
  return {key, call: calls.length};
});
const outside = load('outside') !== load('outside');

interface Gate {
  readonly promise: Promise<void>;
  readonly open: () => void;
}
const gate = (): Gate => {
  let open = () => {};
  const promise = new Promise<void>(resolve => {
    open = resolve;
  });
  return {promise, open};
};
const gates: Record<User, [Gate, Gate]> = {Ada: [gate(), gate()], Bob: [gate(), gate()]};
let opened: Record<User, number> = {Ada: 0, Bob: 0};
/** The objects that each component of a request got, before and after it waits. */
let seen: Record<User, Array<{user: User; value: any}>> = {Ada: [], Bob: []};
let signals: Record<User, Array<AbortSignal>> = {Ada: [], Bob: []};

const Part = async ({user, index}: {user: User; index: 0 | 1}) => {
  seen[user].push({user, value: load('shared')});
  signals[user].push(cacheSignal());
  await gates[user][index].promise;
  seen[user].push({user, value: load('shared')});
  signals[user].push(cacheSignal());
  return user;
};

const destinations: Record<User, Destination> = {Ada: new Destination(), Bob: new Destination()};
for (const user of users) {
  const model = [0, 1].map(index => createElement(Part, {user, index, key: index}));
  pipe(createRequest(model), destinations[user]);
}

/** Lets the next component of a request go on. */
export const open = (user: User) => {
  if (opened[user] === 2) return;
  gates[user][opened[user]].open();
  opened[user]++;
};
/** @fair */
export const run = () => {
  world.runMicrotasks();
  world.runTask();
};

export const cachesPerRequest = () =>
  users.every(user => seen[user].every(({value}) => value === seen[user][0].value));
export const requestsAreApart = () =>
  seen.Ada.length === 0 || seen.Bob.length === 0 || seen.Ada[0].value !== seen.Bob[0].value;
export const callsOncePerRequest = () =>
  calls.filter(key => key === 'shared').length ===
  users.filter(user => seen[user].length > 0).length;
/** There is no request to keep a result for. */
export const outsideIsNotCached = () => outside;
export const signalEndsWithRequest = () =>
  users.every(user => signals[user].every(signal => signal.aborted === destinations[user].isEnded));
const isDone = () => users.every(user => destinations[user].isEnded);
/** @leadsTo isDone */
export const isReady = () => users.every(user => opened[user] === 2);
