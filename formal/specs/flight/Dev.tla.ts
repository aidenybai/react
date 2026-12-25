// @mutant react-server/src/ReactFlightServer.js :: let env = unbadgeConsole(methodName, args); => let env = '';
// @mutant react-server/src/flight/ReactFlightCurrentOwner.js :: if (currentOwner) return currentOwner; => return null;
// @mutant react-server/src/ReactFlightServer.js :: pingedTasks.push(task); => ;
import '../../host/noFinalizationRegistry.js';
import {calls, React, Server, Session, world} from '../../src/flight-dev.ts';
import {isSame} from '../../src/flight-reader.ts';

/**
 * A response in development, with debug info in the same stream or in a channel
 * of its own. The client gets the values of
 * the model, the components that made an element, the message of an error, and
 * each call of the console once, in order, with the badge of the server. The
 * debug info doesn't keep the response from ending.
 */
const {createElement} = React as any;
let hasChannel!: boolean;
type Outcome = 'value' | 'error';

const settle: Partial<Record<Outcome, () => void>> = {};
const later = new Promise((resolve, reject) => {
  settle.value = () => resolve({x: 1});
  settle.error = () => reject(new TypeError('rejected'));
});
later.catch(() => {});
const plain = {map: new Map([['a', new Set([5n])]]), list: [undefined, -0, NaN], text: '$1'};
const Child = async () => {
  console.log('before %s', {a: 1});
  await later;
  console.warn('after');
  return 'child';
};
const Fails = () => {
  throw new RangeError('failed');
};
const Page = () => createElement('main', null, createElement(Child, {name: 'c'}));
const session = new Session(
  {
    plain,
    page: createElement(Page, null),
    fails: Promise.resolve([createElement(Fails, {key: 'f'})]),
    later,
  },
  hasChannel,
);
const {reader, request, root} = session;
world.event(() => {
  session.drain('main', Infinity);
  session.drain('debug', Infinity);
});

let settled: 'no' | Outcome = 'no';
let isAborted = false;
export const settles = (outcome: Outcome) => {
  if (settled !== 'no') return;
  settled = outcome;
  settle[outcome]?.();
};
export const aborts = () => {
  if (isAborted || session.isEnded) return;
  isAborted = true;
  world.event(() => (Server.abort as any)(request, new Error('aborted')));
};
/** @fair */
export const run = () => {
  session.receive();
  world.settle();
};
/** The calls that the client made, without the styles of the badge. */
const replayed = () =>
  calls
    .filter(([, first]: any) => typeof first === 'string' && first.includes('%c'))
    .map(([method, first, , ...args]: any) =>
      JSON.stringify([method, first.slice(first.lastIndexOf('%c') + 3), ...args]),
    );
const logs = ['["log","before %s"," Server ","",{"a":1}]', '["warn","after"," Server ",""]'];

const isDone = () => session.isEnded && reader.waiting === 0 && world.idle;
export const replaysInOrder = () => {
  const seen = replayed();
  return (
    seen.every((call, index) => call === logs[index]) &&
    (!isDone() || isAborted || seen.length === (settled === 'value' ? 2 : 1))
  );
};
export const givesTheModel = () => {
  if (!isDone() || root.state !== 'value') return true;
  const value: any = root.value;
  return (
    isSame(value.plain, plain) &&
    (isAborted ||
      (value.later.state === settled &&
        (settled === 'value'
          ? isSame(value.later.value, {x: 1})
          : value.later.value.message === 'rejected' && value.later.value.name === 'TypeError')))
  );
};
export const givesTheErrorOfTheServer = () => {
  if (!isDone() || isAborted || root.state !== 'value') return true;
  const [error] = (root.value as any).fails.value;
  return (
    error.state === 'error' &&
    error.value.message === 'failed' &&
    error.value.name === 'RangeError' &&
    error.value.environmentName === 'Server'
  );
};
export const tellsWhatMadeTheElement = () => {
  if (!isDone() || isAborted || root.state !== 'value') return true;
  const page = session.raw.value.page;
  return page.type === 'main' && page._owner?.name === 'Page' && page._owner.env === 'Server';
};
/** @leadsTo isDone */
export const canEnd = () => settled !== 'no' || isAborted;
