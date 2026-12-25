// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: ReactSharedInternals.actQueue.push(callback); => (callback);
/**
 * `act` of the development build: "all updates related to these units of
 * interaction have been processed and applied to the DOM before you make any
 * assertions". Also passive effects and what they update.
 */
import {createRoot, flushSync, React, show, world} from '../../src/reconciler-dev.ts';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const limit = 2;
let calls = 0;
let pending = 0;
let wanted = 0;
let late: string | null = null;
let set: (value: number) => void = () => {};

const App = () => {
  const [value, setValue] = React.useState(0);
  const [mirror, setMirror] = React.useState(0);
  set = setValue;
  React.useEffect(() => setMirror(value), [value]);
  return React.createElement('p', {value: `${value} ${mirror}`});
};
const root = createRoot();
React.act(() => root.render(React.createElement(App, null)));

const isDone = () => show(root.container) === `<p ${wanted} ${wanted}></p>`;
const send = (how: 'update' | 'transition') => {
  const value = ++wanted;
  if (how === 'transition') React.startTransition(() => set(value));
  else set(value);
};

/** A callback that isn't async: all is done when `act` returns. */
export const actNow = (how: 'update' | 'transition', isNested: boolean) => {
  if (calls === limit || pending > 0) return;
  calls++;
  React.act(() => (isNested ? void React.act(() => send(how)) : send(how)));
  if (!isDone()) late = 'after act returned';
};

/** An async callback: all is done when the promise of `act` resolves. */
export const actAsync = (how: 'update' | 'transition', isLate: boolean) => {
  if (calls === limit || pending > 0) return;
  calls++;
  pending++;
  const run = async () => {
    // Its type is that of a thenable, not of a promise.
    await (React.act(async () => {
      if (isLate) await null;
      send(how);
    }) as unknown as Promise<void>);
    if (!isDone()) late = 'after the promise resolved';
    pending--;
  };
  run();
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const isNeverLate = () => late === null;

/** No work of React is left for the browser. */
export const leavesNothing = () => pending > 0 || (world.tasks.length === 0 && isDone());

/** @alwaysEventually */
export const finishes = () => pending === 0 && isDone();
