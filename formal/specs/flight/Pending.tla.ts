// @mutant react-server/src/ReactFlightServer.js :: request.pendingChunks -= 2; => request.pendingChunks--;
// @mutant react-server/src/ReactFlightServer.js :: pingedTasks.push(task); => ;
import {createResponse} from '../../src/flight-client.ts';
import {Reader} from '../../src/flight.ts';
import {abort, createRequest, Destination, pipe, world} from '../../src/flight-server.ts';
import {kinds, manifest, places} from '../../src/flight-values.ts';

/**
 * The counter of the rows that are still to come decides when a response ends. It
 * is the number of rows that wait for the destination and of tasks that have no
 * row yet, for every kind of value and of failure, in every place, with a
 * destination that has room for one row at a time, and an abort at any point. So
 * every response ends, and what the client reads from it is settled by its rows.
 *
 * Values with code of their own that throws while they are read aren't covered.
 */
let kind!: keyof typeof kinds;
let place!: keyof typeof places;
let isAborted = false;
const destination = new Destination(1);
const request = createRequest({value: places[place](kinds[kind]())}, {manifest});
pipe(request, destination);

/** @fair */
export const run = () => {
  world.runMicrotasks();
  world.runTask();
};
/** @fair */
export const drain = () => {
  if (request.destination !== null || destination.isEnded) return;
  destination.room = 1;
  world.event(() => pipe(request, destination));
};
export const aborts = () => {
  if (isAborted || destination.isEnded) return;
  isAborted = true;
  world.event(() => abort(request, new Error('aborted')));
};

const reader = new Reader();
/** The client gets the response when it is complete, and isn't told that it is. */
let isRead = false;
/** @fair */
export const reads = () => {
  if (isRead || !destination.isEnded) return;
  isRead = true;
  const response = createResponse({
    moduleMap: {module: {'*': {id: 'module', chunks: [], name: ''}}},
  });
  reader.read(response.row(0));
  response.writeBytes(destination.bytes);
};

const [PENDING, ABORTED, RENDERING] = [0, 3, 5];
/** An aborted task stays in the set. It is done when it has its row. */
const hasRow = (id: number) =>
  [...destination.chunks, ...request.completedErrorChunks].some(
    chunk => typeof chunk === 'string' && chunk.startsWith(`${id.toString(16)}:`),
  );
const unfinished = () =>
  [...request.abortableTasks].filter(
    ({status, id}: any) =>
      status === PENDING || status === RENDERING || (status === ABORTED && !hasRow(id)),
  ).length;
/** A row of text or bytes has two chunks after a mark, which is neither. */
const queued = () =>
  [
    ...request.completedImportChunks,
    ...request.completedRegularChunks,
    ...request.completedErrorChunks,
  ].filter((chunk: unknown) => typeof chunk === 'string' || ArrayBuffer.isView(chunk)).length;

export const endsOnce = () => destination.ends <= 1 && destination.error === undefined;
const isSettled = () => isRead && reader.waiting === 0;
/** @eventuallyAlways */
export const everythingSettles = () => isSettled();

/** @refines ./Pending.tla */
export const refinesPending = () => ({
  unfinished: unfinished(),
  queued: queued(),
  pending: request.pendingChunks,
  ended: destination.isEnded,
});
