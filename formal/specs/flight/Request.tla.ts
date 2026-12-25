// @mutant react-server/src/ReactFlightServer.js :: regularChunks.splice(0, i); => regularChunks.splice(0, i + 1);
// @mutant react-server/src/ReactFlightServer.js :: queueErrorRow(request, encodeReferenceRow(task.id, ref)); => ;
import {abort, createRequest, Destination, pipe, Server, world} from '../../src/flight-server.ts';

/**
 * A response with two promises, in every order of their settling, of the tasks
 * of the server, of an abort or a cancel, and of a destination that is full.
 */
type Id = 1 | 2;
type Outcome = 'value' | 'error';

const ids: Array<0 | Id> = [0, 1, 2];
const settle: Partial<Record<Id, Record<Outcome, () => void>>> = {};
const create = (id: Id): Promise<unknown> => {
  const promise = new Promise((resolve, reject) => {
    settle[id] = {value: () => resolve({id}), error: () => reject(new Error('rejected'))};
  });
  // It can reject before the server has rendered the model.
  promise.catch(() => {});
  return promise;
};

let promises: Record<Id, 'pending' | Outcome> = {1: 'pending', 2: 'pending'};
let isAborted = false;
let isCancelled = false;
/** The writes that are left before the server gets a full destination. */
let drains = 2;

const destination = new Destination(1);
const request = createRequest({first: create(1), second: create(2)}, {onError: () => 'digest'});
pipe(request, destination);

export const settles = (id: Id, outcome: Outcome) => {
  if (promises[id] !== 'pending') return;
  promises[id] = outcome;
  settle[id]?.[outcome]();
};

export const aborts = () => {
  if (isAborted || destination.isEnded) return;
  isAborted = true;
  world.event(() => abort(request, new Error('aborted')));
};

/** What the handler of `close` in `renderToPipeableStream` does. */
export const cancels = () => {
  if (isCancelled || destination.isEnded) return;
  isCancelled = true;
  isAborted = true;
  world.event(() => {
    (Server.stopFlowing as any)(request);
    abort(request, new Error('closed early'));
  });
};

/** @fair */
export const run = () => {
  world.runMicrotasks();
  world.runTask();
};

/** What the handler of `drain` does. The first drains make room for one row, and the last for all. */
export const drain = () => {
  if (isCancelled || request.destination !== null || destination.isEnded) return;
  if (drains > 0) drains--;
  destination.room = drains > 0 ? 1 : 100;
  world.event(() => pipe(request, destination));
};

const lines = (): Array<string> => destination.text.split('\n');
/** What the client got of a row. An abort makes a row that refers to an error. */
const read = (id: number): 'none' | Outcome | 'twice' => {
  const found = lines().filter(line => line.startsWith(`${id}:`));
  if (found.length === 0) return 'none';
  if (found.length > 1) return 'twice';
  const text = found[0].slice(2);
  if (text.startsWith('E')) return 'error';
  const other = text.match(/^"\$(\d)"$/);
  return other === null ? 'value' : read(Number(other[1]));
};
/** The rows of the promises have an id once the model is rendered. */
const row = (id: 0 | Id) => (id === 0 || read(0) === 'value' ? read(id) : 'none');

const rendered = {0: '{"first":"$@1","second":"$@2"}', 1: '{"id":1}', 2: '{"id":2}'};
export const valuesAreRight = () =>
  ids.every(id => row(id) !== 'value' || lines().includes(`${id}:${rendered[id]}`));

/**
 * A finished request ended its destination once, and told the caller's `cacheSignal`.
 * An abort leaves its tasks in `abortableTasks`: they go away with the request.
 */
export const isReleased = (): boolean =>
  !destination.isEnded ||
  (destination.ends === 1 &&
    request.pendingChunks === 0 &&
    (isAborted || request.abortableTasks.size === 0) &&
    request.cacheController.signal.aborted);

const isAnswered = () => destination.isEnded || isCancelled || request.destination === null;
/**
 * An aborted response ends, or waits only for a client that doesn't read.
 * @leadsTo isAnswered
 */
export const isBeingAborted = () => isAborted && !isAnswered();

/** @refines ./Request.tla */
export const refinesRequest = () => ({
  promise: new Map([
    [1, promises[1]],
    [2, promises[2]],
  ]),
  row: new Map(ids.map(id => [id, row(id)])),
  room: request.destination !== null || destination.isEnded,
  busy: !world.idle,
  ending: isCancelled ? 'cancelled' : destination.isEnded ? 'complete' : 'no',
  aborted: isAborted,
});
