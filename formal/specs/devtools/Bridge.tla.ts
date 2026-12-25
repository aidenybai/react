// @mutant react-devtools-shared/src/bridge.js :: this._messageQueue.push({ => this._messageQueue.unshift({
// @mutant react-devtools-shared/src/bridge.js :: if (!this._scheduledFlush) { => if (!this._scheduledFlush && this._messageQueue.length > 1) {
// @mutant react-devtools-shared/src/bridge.js :: for (let i = 0; i < this._messageQueue.length; i++) { => for (let i = 0, n = this._messageQueue.length; i < n; i++) {
import {check, world} from '../../src/World.ts';
import Bridge from '../../.source/devtools/packages/react-devtools-shared/src/bridge.js';

type Text = 'tell' | 'ask' | 'answer' | 'shutdown';

const limit = 3;
const sent: Array<Text> = [];
const wall: Array<Text> = [];
/** What a listener at the other end got. */
const received: Array<Text> = [];
let isDown = false;

let receive: ((message: unknown) => void) | null = null;
const backend = new (Bridge as any)({
  listen: () => () => {},
  // A wall in one page may call the other end at once, which may send an answer.
  send: (event: Text) => {
    wall.push(event);
    receive?.({event, payload: event});
    if (event === 'ask' && !isDown) send('answer');
  },
});
const frontend = new (Bridge as any)({
  listen: (listener: (message: unknown) => void) => {
    receive = listener;
    return () => {
      receive = null;
    };
  },
  send: () => {},
});
for (const event of ['tell', 'ask', 'answer', 'shutdown'] as const)
  frontend.addListener(event, (payload: Text) => received.push(payload));

const send = (event: Text) => {
  sent.push(event);
  backend.send(event);
};

export const sendMessage = (event: 'tell' | 'ask') => {
  if (isDown || sent.length >= limit) return;
  send(event);
};

export const shutdown = () => {
  if (isDown) return;
  isDown = true;
  sent.push('shutdown');
  backend.shutdown();
};

/** @fair */
export const runMicrotask = () => {
  world.runMicrotasks();
};

export const listenerGetsAll = () => received.join() === wall.join();

/** The microtask of a bridge that was shut down in the meantime does nothing. */
export const endsForGood = () =>
  !isDown || (backend._messageQueue.length === 0 && wall.length === sent.length);

/** Each call of a bridge that is shut down throws, and reaches nobody. */
export const refusesAfterShutdown = (call: 'send' | 'emit' | 'addListener' | 'shutdown') => {
  if (!isDown) return;
  let message = '';
  try {
    backend[call]('tell', () => {});
  } catch (error: any) {
    message = error.message;
  }
  check(message.includes('has been shut down'), `${call} after shutdown: ${message}`);
  check(wall.length === sent.length, `${call} after shutdown reached the wall`);
};

/** @alwaysEventually */
export const delivers = () => wall.length === sent.length;

/** @refines ./Bridge.tla */
export const refinesBridge = () => ({
  sent: [...sent],
  wall: [...wall],
  queue: backend._messageQueue.map(({event}: {event: Text}) => event),
  scheduled: backend._scheduledFlush as boolean,
  down: isDown,
});
