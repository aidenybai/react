// @mutant react-reconciler/src/ReactFiberHooks.js :: return initialValue; => return value;
// @mutant react-reconciler/src/ReactFiberWorkLoop.js :: workInProgressDeferredLane = claimNextTransitionDeferredLane(); => workInProgressDeferredLane = NoLane;
/**
 * "`initialValue`: A value to use during the initial render of a component."
 * "During the initial render, the returned deferred value will be the
 * `initialValue` [...]. Then it will schedule a re-render in the background."
 */
import {createRoot, dispatch, flushSync, React, world} from '../../src/reconciler.ts';

const limit = 3;
let updates = 0;
let typed = 0;
let isOpen = false;
/** What each mount of the component committed. */
let commits: Array<string | number> = [];
let set: (state: {isOpen: boolean; typed: number}) => void = () => {};

const Slow = ({value}: {value: string | number}) => React.createElement('i', {value});
const Results = ({text}: {text: number}) => {
  const value = React.useDeferredValue(text as string | number, 'initial');
  React.useInsertionEffect(() => {
    commits = [];
  }, []);
  React.useInsertionEffect(() => {
    commits = [...commits, value];
  }, [value]);
  return [
    React.createElement(Slow, {key: 'a', value}),
    React.createElement(Slow, {key: 'b', value}),
  ];
};
const App = () => {
  const [state, setState] = React.useState({isOpen, typed});
  set = setState;
  return [
    React.createElement('b', {key: 'b', value: state.typed}),
    state.isOpen ? React.createElement(Results, {key: 'r', text: state.typed}) : null,
  ];
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));

const update = (how: 'click' | 'transition') => {
  const state = {isOpen, typed};
  dispatch(how === 'click' ? 'discrete' : 'default', () =>
    how === 'transition' ? React.startTransition(() => set(state)) : set(state),
  );
};
export const type = (how: 'click' | 'transition') => {
  if (updates === limit || typed === 2 || !isOpen) return;
  updates++;
  typed++;
  update(how);
};
export const toggle = (how: 'click' | 'transition') => {
  if (updates === limit) return;
  updates++;
  isOpen = !isOpen;
  update(how);
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 5) => {
  world.runTask(0, reads);
};

const shown = () => root.container.children.map(({value}: any) => value as number | 'initial');

export const neverTears = () => shown()[1] === shown()[2];

/** A mount shows the initial value first, and only then. */
export const startsWithTheInitialValue = () =>
  commits.every((value, index) => (value === 'initial') === (index === 0));

/** @alwaysEventually */
export const finishes = () =>
  world.idle && shown().join() === (isOpen ? [typed, typed, typed] : [typed]).join();

/** @refines ./DeferredInitial.tla */
export const refinesDeferredInitial = () => {
  const [text, value] = shown();
  return {
    typed,
    text,
    body: value === undefined ? 'closed' : value === 'initial' ? 'initial' : 'value',
    value: typeof value === 'number' ? value : 0,
  };
};
