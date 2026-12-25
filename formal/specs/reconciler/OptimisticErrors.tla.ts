// @mutant react-reconciler/src/ReactFiberHooks.js :: revertLane: requestTransitionLane(transition), => revertLane: NoLane,
// @mutant react/src/ReactStartTransition.js :: returnValue.then(noop, reportGlobalError); => returnValue.then(noop, noop);
/**
 * `useOptimistic` with a reducer, clicks that change the state below, and
 * actions that fail: "revert optimistic updates to their original value
 * automatically". "The reducer runs again when the state changes."
 */
import {createRoot, dispatch, flushSync, React, world} from '../../src/reconciler.ts';

const limit = 3;
let events = 0;
let clicked = 0;
let succeeded = 0;
let failed = 0;
/** The actions that overlap, and the successes of those that all have their answer. */
let group = 0;
let ready = 0;
const answers: Array<(isError: boolean) => void> = [];
let click: () => void = () => {};
let send: () => Promise<void> = () => Promise.resolve();

type Entries = {clicked: number; saved: number; optimistic: number};
const App = () => {
  const [entries, setEntries] = React.useState({clicked: 0, saved: 0});
  const [shown, addOptimistic] = React.useOptimistic(
    {...entries, optimistic: 0},
    (state: Entries, count: number) => ({...state, optimistic: state.optimistic + count}),
  );
  click = () => setEntries((state: any) => ({...state, clicked: state.clicked + 1}));
  send = () => {
    addOptimistic(1);
    return new Promise<void>((resolve, reject) => {
      answers.push(isError => {
        if (isError) reject(new Error('refused'));
        else {
          React.startTransition(() =>
            setEntries((state: any) => ({...state, saved: state.saved + 1})),
          );
          resolve();
        }
      });
    });
  };
  return React.createElement('p', {
    value: `${shown.clicked} ${shown.saved} ${shown.optimistic}`,
  });
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));

const shown = () => {
  const [clicks, saved, optimistic] = (root.container.children[0].value as string)
    .split(' ')
    .map(Number);
  return {clicked: clicks, saved, optimistic} as Entries;
};

export const add = () => {
  if (events === limit || clicked === 1) return;
  events++;
  clicked++;
  dispatch('discrete', () => click());
};

export const start = () => {
  if (events === limit) return;
  events++;
  group++;
  dispatch('discrete', () => React.startTransition(() => send()));
};

/** @fair */
export const answer = (isError: boolean) => {
  const settle = answers.shift();
  if (settle === undefined) return;
  if (isError) failed++;
  else succeeded++;
  if (answers.length === 0) {
    group = 0;
    ready = succeeded;
  }
  world.event(() => settle(isError));
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const showsClicksAtOnce = () => shown().clicked === clicked;

export const reportsEachErrorOnce = () => world.errors.length === failed;

/** @alwaysEventually */
export const finishes = () => {
  const {saved, optimistic} = shown();
  return world.idle && answers.length === 0 && saved === succeeded && optimistic === 0;
};

/** @refines ./OptimisticErrors.tla */
export const refinesOptimisticErrors = () => {
  const {saved, optimistic} = shown();
  return {clicked, running: answers.length, succeeded, failed, group, ready, saved, optimistic};
};
