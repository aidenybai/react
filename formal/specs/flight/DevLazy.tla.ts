// @mutant react-server/src/ReactFlightServer.js :: emitOutlinedDebugModelChunk(request, id, counter, retainedValue); => ;
// @mutant react-client/src/ReactFlightClient.js :: debugChannelCallback('P:' + ref); => ;
// @mutant react-server/src/ReactFlightServer.js :: return '$Y' + id.toString(16); => return '$Y';
import '../../host/neverCollects.js';
import {calls, React, Server, Session, world} from '../../src/flight-dev.ts';

/**
 * A log of the server with more objects than are sent with it, in development, with a
 * debug channel. The client asks the server for the others as somebody opens the
 * object. Until one is there, its property says that it is omitted, and
 * then it is the value of the server, for good. A promise that was pending arrives in
 * the same way. The response stays open until the client has asked for everything, or
 * the server lets go of what is left, and then it ends. A pending promise that the
 * client has asked for keeps it open until the promise settles.
 */
/**
 * The log has 10 objects, and so has each answer. The client asks for the first ones
 * when it gets the log, and for the last ones when somebody opens the object.
 */
const depth = 24;
const createDeep = (level: number): any =>
  level === 0 ? 'the end' : {level, next: createDeep(level - 1)};
const settle: Partial<Record<'value' | 'error', () => void>> = {};
let settled: 'no' | 'value' | 'error' = 'no';
const later = new Promise((resolve, reject) => {
  settle.value = () => resolve({x: 1});
  settle.error = () => reject(new Error('rejected'));
});
later.catch(() => {});

const Page = () => {
  console.log('%s', 'deep', createDeep(depth), later);
  return 'page';
};
const session = new Session({page: (React as any).createElement(Page, null)}, true);
const {reader, request, root} = session;
world.event(() => {
  session.drain('main', Infinity);
  session.drain('debug', Infinity);
});

/** What the client has read of the object so far. */
let level = depth;
let hasEnd = false;
let isWrong = false;
let hasOpened = false;
let promise: 'unread' | 'waiting' | 'value' | 'error' = 'unread';
let isClosed = false;

const getArguments = (): null | Array<any> => {
  const call = calls.find(([, first]: any) => String(first).includes('%c'));
  return call === undefined ? null : call.slice(-2);
};

export const settles = (outcome: 'value' | 'error') => {
  if (settled !== 'no') return;
  settled = outcome;
  settle[outcome]?.();
};
/** @fair */
export const run = () => {
  session.receive();
  world.settle();
};
/** Somebody opens the object in the console, as deep as it goes. @fair */
export const reads = () => {
  const args = getArguments();
  if (args === null) return;
  hasOpened = true;
  world.event(() => {
    let value = args[0];
    try {
      for (level = depth; level > 0; level--) {
        if (typeof value !== 'object') break;
        if (value.level !== level) isWrong = true;
        value = value.next;
      }
      hasEnd ||= value === 'the end';
      // What is missing says so.
      if (level > 0 && !String(value).startsWith('This object has been omitted')) isWrong = true;
    } catch (error: any) {
      // It won't come anymore.
      if (!session.isEnded || error.message !== 'Connection closed.') isWrong = true;
    }
    if (promise !== 'unread') return;
    promise = 'waiting';
    args[1].then(
      (value: any) => void (promise = value.x === 1 ? 'value' : 'unread'),
      () => void (promise = 'error'),
    );
  });
};
/** The connection of the debug channel is closed. */
export const closes = () => {
  if (isClosed) return;
  isClosed = true;
  world.event(() => (Server.closeDebugChannel as any)(request));
};

export const isNeverWrong = () =>
  !isWrong && (root.state !== 'value' || (root.value as any).page === 'page');
export const givesThePromise = () =>
  promise === 'unread' ||
  promise === 'waiting' ||
  promise === settled ||
  (promise === 'error' && isClosed);
const isRead = () => hasEnd && promise !== 'unread' && promise !== 'waiting';
export const staysOpenForTheRest = () => !session.isEnded || hasOpened || isClosed;
const isDone = () =>
  session.isEnded && reader.waiting === 0 && world.idle && (isClosed || isRead());
/** @leadsTo isDone */
export const canEnd = () => settled !== 'no';
