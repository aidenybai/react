// @mutant react-reconciler/src/ReactFiberTransitionTypes.js :: root.transitionTypes = null; => (root.transitionTypes);
// @mutant react-reconciler/src/ReactFiberTransitionTypes.js :: if (includesTransitionLane(root.pendingLanes)) { => if (false) {
/**
 * `addTransitionType`: "If multiple transitions are combined, all Transition
 * Types are collected", and "Transition Types are reset after each commit".
 */
import {createRoot, dispatch, flushSync, host, React, world} from '../../src/reconciler.ts';

const limit = 3;
let updates = 0;
/** The types of the transitions so far, and what each shows. */
let sent: Array<{type: string; value: number}> = [];
let isRunning = false;
let set: (value: number) => void = () => {};
const App = () => {
  const [value, setValue] = React.useState(0);
  set = setValue;
  return React.createElement(
    React.ViewTransition,
    null,
    React.createElement('p', {value}, React.createElement('i', {value})),
  );
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));

const shown = () => root.container.children[0].value as number;

/**
 * `isAsync` adds the type and the update after an `await` of an async action. With `isTwo`, the
 * event has another transition. No transition starts while another waits, as the first commit
 * takes the types of all: https://github.com/react/react/issues/37712.
 */
export const transition = (isAsync: boolean, isTwo: boolean) => {
  if (updates === limit || !world.idle || isRunning) return;
  const value = ++updates;
  const type = `type${value}`;
  const change = () => {
    React.addTransitionType(type);
    set(value);
  };
  sent = [...sent, {type, value}];
  isRunning = isAsync;
  dispatch('default', () => {
    if (isTwo) React.startTransition(() => React.addTransitionType(`other${value}`));
    React.startTransition(
      isAsync
        ? async () => {
            await null;
            React.startTransition(change);
            isRunning = false;
          }
        : change,
    );
  });
};

export const click = () => {
  if (updates === limit) return;
  const value = ++updates;
  dispatch('discrete', () => set(value));
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 5 | 7) => {
  world.runTask(0, reads);
};

const received = () => (host.browser.transitionTypes as Array<Array<string>>).flat();

export const noneComesTwice = () => new Set(received()).size === received().length;

/** The commit that shows a transition has its type. */
export const comesWithItsUpdate = () =>
  sent.every(({type, value}) => value !== shown() || received().includes(type));

/** @alwaysEventually */
export const finishes = () => world.idle && !isRunning && shown() === updates;
