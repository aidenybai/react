// @mutant react-reconciler/src/ReactFiberGestureScheduler.js :: gesture.prev.next = gesture.next; => gesture.prev.next = gesture;
// @mutant react-reconciler/src/ReactFiberGestureScheduler.js :: root.pendingGestures = gesture.next; => root.pendingGestures = gesture;
/** `unstable_startGestureTransition` of the experimental build. */
import {
  createRoot,
  dispatch,
  flushSync,
  host,
  React,
  show,
  world,
} from '../../src/reconciler-experimental.ts';

type Name = 'across' | 'down';

const limit = 2;
let starts = 0;
let queue: Array<Name> = [];
let commits = 0;
const ends: Partial<Record<Name, () => void>> = {};
const timelines = {
  across: {currentTime: 0, animate: () => () => {}},
  down: {currentTime: 0, animate: () => () => {}},
};
let swipe: () => void = () => {};
let settleOn: (count: number) => void = () => {};

const App = () => {
  const [count, setCount] = React.useState(0);
  const [optimistic, setOptimistic] = React.useOptimistic(count);
  settleOn = setCount;
  swipe = () => setOptimistic(100);
  return React.createElement('p', {value: optimistic});
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));

/**
 * No gesture goes on while an action waits, and the first of two gestures doesn't end before the
 * second. Both would show the bugs of repros/bugs/reconciler-gesture-end-forgets-transition.ts
 * and repros/bugs/reconciler-ended-gesture-stays-in-queue.ts.
 */
export const start = (name: Name) => {
  if (starts === limit || queue.includes(name)) return;
  if (root.container.children[0].value !== commits) return;
  starts++;
  queue = [...queue, name];
  timelines[name].currentTime = 0;
  dispatch('continuous', () => {
    ends[name] = React.unstable_startGestureTransition(timelines[name], () => swipe());
  });
};

/** An action in the same event replaces the state that the gesture showed. */
export const end = (name: Name, how: 'back' | 'action') => {
  if (queue[queue.length - 1] !== name || (how === 'action' && queue.length > 1)) return;
  queue = queue.filter(other => other !== name);
  dispatch('discrete', () => {
    if (how === 'action') {
      commits++;
      React.startTransition(() => settleOn(commits));
    }
    ends[name]!();
  });
  delete ends[name];
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 5 | 6) => {
  world.runTask(0, reads);
};

const running = () =>
  (host.browser.runningGestures as Array<object>).map(timeline =>
    timeline === timelines.across ? 'across' : 'down',
  );

export const runsOneAtMost = () => running().length <= 1;

/** A gesture shows in clones. The screen itself changes only when an action commits. */
export const neverCommitsTheGesture = () => {
  const shown = root.container.children[0].value as number;
  return shown <= commits && show(root.container) === `<p ${shown}></p>`;
};

/** @alwaysEventually */
export const finishes = () =>
  world.idle &&
  running().length === Math.min(queue.length, 1) &&
  root.container.children[0].value === commits;

/** @refines ./GestureQueue.tla */
export const refinesGestureQueue = () => ({queue, running: running()[0] ?? 'none'});
