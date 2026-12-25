// @mutant react-server/src/ReactFlightServer.js :: teeDispatcher.t(tee, id, text); => teeDispatcher.t(tee, id, text.slice(1));
// @mutant react-client/src/ReactFlightClientTee.js :: abortRow(tee._response, => void (tee._response,
// @mutant react-server/src/ReactFlightServer.js :: pingedTasks.push(task); => ;
import {
  attachTee,
  Connection,
  createRequest,
  Server,
  world,
} from '../../src/flight-experimental.ts';
import {isSame} from '../../src/flight-reader.ts';
import {models, start} from '../../src/flight-tee.ts';

/**
 * A tee gives a client in the same process what a client gets from the bytes:
 * the same values, the same objects shared, and the same errors. It doesn't
 * change the bytes, and it doesn't wait for the destination.
 */
let name!: keyof typeof models;

/** One render with a tee, and one without. */
const teed = start(name, createRequest);
const alone = start(name, createRequest);
const tee = attachTee(teed.request);
for (const {request} of [teed, alone]) (Server.startWork as any)(request);
/**
 * Only `iterables` can fail, and a stream that fails while the destination is full isn't checked.
 */
const room = name === 'iterables' ? Infinity : 1;
const client = new Connection(teed.request, room);
const other = new Connection(alone.request, room);
let isReading = false;
let settled: 'no' | 'value' | 'error' = 'no';
let isAborted = false;

export const settles = (outcome: 'value' | 'error') => {
  if (settled !== 'no') return;
  settled = outcome;
  teed.settle[outcome]?.();
  alone.settle[outcome]?.();
};
export const aborts = () => {
  if (isAborted || client.isEnded) return;
  isAborted = true;
  world.event(() => {
    for (const {request} of [teed, alone]) (Server.abort as any)(request, new Error('aborted'));
  });
};
/** @fair */
export const run = () => world.settle();
export const connects = () => {
  isReading = true;
};
export const drain = () => {
  if (!isReading) return;
  world.event(() => {
    client.drain(room);
    other.drain(room);
  });
};

const isDone = () => client.isEnded && client.reader.waiting === 0;
export const readsTheSame = () =>
  !isDone() || tee.reader.waiting > 0 || isSame(tee.root, client.root);
/** The tee is never behind the bytes. */
export const teeIsNotBehind = () => !isDone() || tee.reader.waiting === 0;
export const bytesAreTheSame = () => client.text === other.text;
const teeIsDone = () => tee.reader.waiting === 0 && world.idle;
/**
 * The tee ends, also when nobody reads the bytes.
 * @leadsTo teeIsDone
 */
export const canEnd = () => settled !== 'no' || isAborted;
