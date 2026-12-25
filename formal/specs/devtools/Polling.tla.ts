// @mutant react-devtools-shared/src/inspectedElementCache.js :: status !== 'aborted' && status !== 'paused'; => status !== 'paused';
// @mutant react-devtools-shared/src/backendAPI.js :: if (data.responseID === requestID) { => if (data.responseID !== requestID) {
// @mutant react-devtools-shared/src/inspectedElementCache.js :: createPromiseWhichResolvesInOneSecond(), => Promise.resolve(),
import {world} from '../../src/World.ts';
import '../../src/devtools-globals.ts';
import {addRoot, createStore, mount} from '../../src/devtools-store.ts';
import {startElementUpdatesPolling} from '../../.source/devtools/packages/react-devtools-shared/src/inspectedElementCache.js';

const rounds = 4;
const switches = 2;

/** An emitter in place of the bridge: only `inspectElement` and its answer matter here. */
const listeners = new Map<string, Array<(data: unknown) => void>>();
const requests: Array<any> = [];
const bridge = {
  addListener: (event: string, listener: (data: unknown) => void) => {
    listeners.set(event, [...(listeners.get(event) ?? []), listener]);
  },
  removeListener: (event: string, listener: (data: unknown) => void) => {
    listeners.set(
      event,
      (listeners.get(event) ?? []).filter(other => other !== listener),
    );
  },
  send: (_event: string, payload: unknown) => {
    requests.push(payload);
  },
};
const emit = (event: string, data?: unknown) => {
  (listeners.get(event) ?? []).forEach(listener => listener(data));
};

const store = createStore();
addRoot(store, 1);
mount(store, 1, 1, {id: 2, name: 'App'});

let left = 0;
let state: 'running' | 'paused' | 'aborted' = 'running';
/** How often the panel got data. */
let updates = 0;
const polling = (startElementUpdatesPolling as any)({
  bridge,
  element: store.getElementByID(2),
  setCache: () => {
    updates++;
  },
  store,
});
world.runMicrotasks();

/** The timer that ends the round. The other one gives up on the request after five seconds. */
const getSecond = () => world.timers.find(({at}) => at === 1000);
const isWaiting = () => (listeners.get('inspectedElement') ?? []).length > 0;
const data = {
  props: null,
  hooks: null,
  state: null,
  context: null,
  suspendedBy: null,
  owners: null,
};

/** @fair */
export const answer = (type: 'full-data' | 'no-change' | 'not-found') => {
  if (!isWaiting() || requests.length === rounds) return;
  const {requestID, id} = requests.at(-1);
  emit('inspectedElement', {responseID: requestID, id, type, value: {...data, id}});
  world.runMicrotasks();
};

/** @fair */
export const tick = () => {
  const second = getSecond();
  if (second === undefined || requests.length === rounds) return;
  world.timers = world.timers.filter(timer => timer !== second);
  second.run();
  world.runMicrotasks();
};

export const pause = () => {
  if (state !== 'running' || left === switches) return;
  left++;
  state = 'paused';
  polling.pause();
  emit('pauseElementPolling');
  world.runMicrotasks();
};

/**
 * Only after the second: see repros/bugs/devtools-polling-twice.ts.
 * @fair
 */
export const resume = () => {
  if (state !== 'paused' || getSecond() !== undefined) return;
  state = 'running';
  polling.resume();
  world.runMicrotasks();
};

/** The panel drops its listeners first, so nothing resumes it later. */
export const abort = () => {
  if (state === 'aborted') return;
  state = 'aborted';
  polling.abort();
  world.runMicrotasks();
};

/** An answer that belongs to an old request changes nothing. */
export const answerLate = () => {
  if (requests.length < 2) return;
  emit('inspectedElement', {responseID: requests[0].requestID, type: 'not-found'});
  world.runMicrotasks();
};

/** At most one request and one second at a time. */
export const asksOnce = () =>
  (listeners.get('inspectedElement') ?? []).length <= 1 &&
  world.timers.filter(({at}) => at === 1000).length <= 1;

/** Listeners and timers go away with their request. */
export const cleansUp = () =>
  isWaiting() || (world.timers.every(({at}) => at === 1000) && !listeners.get('shutdown')?.length);

export const updatesOncePerRequest = () => updates <= requests.length;

/** @alwaysEventually */
export const goesOn = () => state === 'aborted' || requests.length === rounds;

/** @refines ./Polling.tla */
export const refinesPolling = () => ({
  state,
  asked: requests.length,
  left,
  waiting: isWaiting(),
  ticking: getSecond() !== undefined,
});
