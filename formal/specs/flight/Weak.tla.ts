// @mutant react-server/src/ReactFlightServer.js :: return '$w' + id.toString(16); => return '$@' + id.toString(16);
// @mutant react-server/src/ReactFlightServer.js :: pingedTasks.push(task); => ;
import {Connection, createRequest, Server, world} from '../../src/flight-experimental.ts';

/**
 * A thenable whose status is `pending_weak` next to a promise. The response
 * doesn't wait for it. If it settles while the promise is still pending, the
 * client gets what it gave. If not, the client may get nothing, and then it isn't
 * told that something is missing. Two listeners can't get two rows.
 */
type Outcome = 'value' | 'error';
/** Tells its listeners at once, or in a microtask as a promise does. */
let isSync!: boolean;

const listeners: Array<Record<Outcome, (value: unknown) => void>> = [];
const tell = (outcome: Outcome) => () =>
  listeners.forEach(listener => listener[outcome](outcome === 'value' ? {a: 1} : 'failed'));
const weak = {
  status: 'pending_weak',
  then(value: () => void, error: () => void) {
    listeners.push({value, error});
  },
};
let open = () => {};
const later = new Promise<string>(resolve => {
  open = () => resolve('later');
});
const request = createRequest({weak, again: weak, later});
(Server.startWork as any)(request);
const client = new Connection(request, 1);
world.event(() => client.drain(1));

let settled: 'no' | Outcome = 'no';
let isOpen = false;
let isAborted = false;
let hasRun = false;
/** Something else kept the response open when it settled, and the model had been rendered. */
let isDelivered = false;

export const settles = (outcome: Outcome) => {
  if (settled !== 'no') return;
  settled = outcome;
  isDelivered = hasRun && !isOpen && !isAborted;
  world.event(isSync ? tell(outcome) : () => queueMicrotask(tell(outcome)));
};
export const opens = () => {
  if (isOpen) return;
  isOpen = true;
  open();
};
export const aborts = () => {
  if (isAborted || client.isEnded) return;
  isAborted = true;
  world.event(() => (Server.abort as any)(request, new Error('aborted')));
};
/** @fair */
export const run = () => {
  hasRun = true;
  world.runMicrotasks();
  world.runTask();
};
/** @fair */
export const drain = () => world.event(() => client.drain(1));

const isDone = () => client.isEnded && world.idle;
const isRight = (seen: any): boolean =>
  seen.state === settled && (settled === 'error' || seen.value.a === 1);
export const givesTheValueOrNothing = () => {
  const {state, value} = client.root;
  if (!isDone() || state !== 'value') return true;
  const {weak, again, later}: any = value;
  return (
    weak === again &&
    (isRight(weak) ||
      (weak.state === 'waiting' && !isDelivered) ||
      // An abort stops the row like any other one that was still being written.
      (weak.state === 'error' && isAborted && settled !== 'no')) &&
    (later.state === 'value' || isAborted)
  );
};
/**
 * The weak one doesn't keep it open.
 * @leadsTo isDone
 */
export const canEnd = () => isOpen || isAborted;
