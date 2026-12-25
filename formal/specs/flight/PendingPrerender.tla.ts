// @mutant react-server/src/ReactFlightServer.js :: // leaving the reference unfulfilled. => return;
// @mutant react-server/src/ReactFlightServer.js :: pingedTasks.push(task); => ;
import {createResponse} from '../../src/flight-client.ts';
import {Reader} from '../../src/flight.ts';
import {abort, createRequest, Destination, pipe, world} from '../../src/flight-server.ts';
import {kinds, manifest, places} from '../../src/flight-values.ts';

/**
 * The counter of `Pending.tla` in a prerender, for the same values in the same
 * places. The result has a destination once it is ready. What an abort halts is
 * taken off the counter without a row, so an aborted prerender ends, too, and
 * without an abort all that the client reads is settled.
 */
let kind!: keyof typeof kinds;
let place!: keyof typeof places;
let isAborted = false;
let ready = 0;
let fatal = 0;
const destination = new Destination(1);
const request = createRequest(
  {value: places[place](kinds[kind]())},
  {
    manifest,
    onFatalError: () => fatal++,
    onAllReady: () => {
      ready++;
      pipe(request, destination);
    },
  },
);

/** @fair */
export const run = () => {
  world.runMicrotasks();
  world.runTask();
};
/** @fair */
export const drain = () => {
  if (ready === 0 || request.destination !== null || destination.isEnded) return;
  destination.room = 1;
  world.event(() => pipe(request, destination));
};
export const aborts = () => {
  if (isAborted || ready > 0) return;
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
/** The tasks that an abort halts are done when the prerender is ready. */
const unfinished = () =>
  [...request.abortableTasks].filter(
    ({status}: any) =>
      status === PENDING || status === RENDERING || (status === ABORTED && ready === 0),
  ).length;
/** A row of text or bytes has two chunks after a mark, which is neither. */
const queued = () =>
  [
    ...request.completedImportChunks,
    ...request.completedRegularChunks,
    ...request.completedErrorChunks,
  ].filter((chunk: unknown) => typeof chunk === 'string' || ArrayBuffer.isView(chunk)).length;

export const readyOnce = () => ready <= 1 && fatal === 0;
export const endsOnce = () => destination.ends <= 1 && destination.error === undefined;
/** @eventuallyAlways */
export const everythingSettles = () => isRead && (isAborted || reader.waiting === 0);

/** @refines ./Pending.tla */
export const refinesPending = () => ({
  unfinished: unfinished(),
  queued: queued(),
  pending: request.pendingChunks,
  ended: destination.isEnded,
});
