// @mutant react-reconciler/src/ReactFiberHooks.js :: !includesOnlyNonUrgentLanes(renderLanes) && !isRenderingDeferredWork(); => false;
// @mutant react-reconciler/src/ReactFiberWorkLoop.js :: workInProgressDeferredLane = claimNextTransitionDeferredLane(); => workInProgressDeferredLane = NoLane;
import {createRoot, dispatch, flushSync, React, world} from '../../src/reconciler.ts';

const limit = 3;
let typed = 0;
let type: (value: number) => void = () => {};

const Slow = ({value}: {value: number}) => React.createElement('i', {value});
const App = () => {
  const [text, setText] = React.useState(0);
  const deferred = React.useDeferredValue(text);
  type = setText;
  return [
    React.createElement('b', {key: 'b', value: text}),
    React.createElement(Slow, {key: 'i', value: deferred}),
    React.createElement('u', {key: 'u', value: deferred}),
  ];
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));

export const typeInto = (how: 'click' | 'transition') => {
  if (typed === limit) return;
  const value = ++typed;
  dispatch(how === 'click' ? 'discrete' : 'default', () =>
    how === 'transition' ? React.startTransition(() => type(value)) : type(value),
  );
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 5 | 6 | 7) => {
  world.runTask(0, reads);
};

const shown = () => root.container.children.map(({value}: any) => value as number);

export const neverTears = () => shown()[1] === shown()[2];

/** @alwaysEventually */
export const finishes = () => world.idle && shown().every(value => value === typed);

/** @refines ./Deferred.tla */
export const refinesDeferred = () => ({
  typed,
  text: shown()[0],
  deferred: shown()[1],
  busy: !world.idle,
});
