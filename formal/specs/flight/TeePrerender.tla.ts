// @mutant react-server/src/ReactFlightServer.js :: pingedTasks.push(task); => ;
// @mutant react-server/src/ReactFlightServer.js :: teeDispatcher.t(tee, id, text); => teeDispatcher.t(tee, id, text.slice(1));
import {
  attachTee,
  Connection,
  createPrerender,
  Server,
  world,
} from '../../src/flight-experimental.ts';
import {isSame} from '../../src/flight-reader.ts';
import {models, start} from '../../src/flight-tee.ts';

/**
 * The tee of a prerender. It gets the values as they are rendered, before the
 * prerender is ready, and ends with it. Once the bytes are read, both clients
 * have the same: also after an abort, when what was halted isn't there.
 */
let name!: keyof typeof models;
let ready = 0;
let fatal = 0;
const {request, settle} = start(name, model =>
  createPrerender(
    model,
    () => ready++,
    () => fatal++,
  ),
);
const tee = attachTee(request);
(Server.startWork as any)(request);
let client: null | Connection = null;
let settled: 'no' | 'value' | 'error' = 'no';
let isAborted = false;

export const settles = (outcome: 'value' | 'error') => {
  if (settled !== 'no') return;
  settled = outcome;
  settle[outcome]?.();
};
export const aborts = () => {
  if (isAborted || ready > 0) return;
  isAborted = true;
  world.event(() => (Server.abort as any)(request, new Error('aborted')));
};
/** @fair */
export const run = () => {
  world.runMicrotasks();
  world.runTask();
};
/** @fair */
export const reads = () => {
  if (ready === 0 || client !== null) return;
  client = new Connection(request, Infinity);
  world.event(() => client?.drain(Infinity));
};

export const readyOnce = () => ready <= 1 && fatal === 0;
export const readsTheSame = () =>
  client === null ||
  !client.isEnded ||
  !world.idle ||
  (client.reader.waiting === tee.reader.waiting && isSame(tee.root, client.root));
const isDone = () => client !== null && client.isEnded && world.idle;
/** @leadsTo isDone */
export const canEnd = () => settled !== 'no' || isAborted;
