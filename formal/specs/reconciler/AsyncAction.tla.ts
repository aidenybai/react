// @mutant react-reconciler/src/ReactFiberAsyncAction.js :: currentEntangledPendingCount++; => currentEntangledPendingCount = 1;
// @mutant react-reconciler/src/ReactFiberHooks.js :: revertLane: requestTransitionLane(transition), => revertLane: SyncLane,
import {createRoot, dispatch, flushSync, React, show, world} from '../../src/reconciler.ts';

const limit = 2;
let started = 0;
let isInterrupted = false;
let answers: Array<() => void> = [];
let click: () => void = () => {};

const App = () => {
  const [count, setCount] = React.useState(0);
  const [optimistic, addOptimistic] = React.useOptimistic(count, (state: number) => state + 1);
  const [isPending, startTransition] = React.useTransition();
  click = () =>
    startTransition(async () => {
      addOptimistic(null);
      await new Promise<void>(resolve => {
        answers.push(resolve);
      });
      React.startTransition(() => setCount((state: number) => state + 1));
    });
  return React.createElement(
    'p',
    {value: optimistic},
    React.createElement('i', {value: count}),
    React.createElement('i', {value: isPending}),
  );
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));

export const start = () => {
  if (started === limit) return;
  started++;
  dispatch('discrete', () => click());
};

/**
 * An answer in the middle of a render of the action's lane shows the bug of
 * repros/bugs/reconciler-async-action-commits-in-two-parts.ts, so it waits for the end of it.
 * @fair
 */
export const respond = (index: 0 | 1) => {
  if (isInterrupted || index >= answers.length) return;
  const answer = answers[index];
  answers = answers.filter(other => other !== answer);
  world.event(() => answer());
};

/** @fair */
export const run = () => {
  world.runTask();
  isInterrupted = false;
};

export const runUntilPaint = (reads: 4 | 6 | 8) => {
  if (world.runTask(0, reads)) isInterrupted = !world.idle;
};

const screen = () => {
  const {value, children} = root.container.children[0];
  return {
    optimistic: value as number,
    real: children[0].value as number,
    isPending: children[1].value as boolean,
  };
};

/** "The optimistic state is shown until the action is done", then the real one, with nothing between. */
export const alwaysShowsTheResult = () => screen().optimistic === started;

/** @alwaysEventually */
export const finishes = () => world.idle && answers.length === 0 && screen().real === started;

/** @refines ./AsyncAction.tla */
export const refinesAsyncAction = () => ({
  started,
  running: answers.length,
  real: screen().real,
  pending: screen().isPending,
});
