// @mutant react-reconciler/src/ReactFiberGestureScheduler.js :: commitCallback(); => (commitCallback);
// @mutant react-reconciler/src/ReactFiberHooks.js :: if (scheduledGesture.count === 0 && !scheduledGesture.committing) { => if (scheduledGesture.count === 0) {
/**
 * A gesture that ends past the middle of its timeline: "If the end state is
 * closer to the end than the beginning then we commit into the end state before
 * reverting back (or applying a new Transition). Otherwise we just revert back."
 */
import {
  createRoot,
  dispatch,
  flushSync,
  host,
  React,
  world,
} from '../../src/reconciler-experimental.ts';

const limit = 2;
let starts = 0;
let count = 0;
let phase: 'none' | 'active' | 'ended' = 'none';
/** Whether the last gesture ended past the middle while its view transition ran. */
let isCommitted = false;
let stop: () => void = () => {};
const timeline = {currentTime: 0, animate: () => () => {}};
let swipe: () => void = () => {};
let settleOn: (count: number) => void = () => {};
/** What the screen had after the gesture ended. */
let seen: Array<number> = [];

const App = () => {
  const [state, setState] = React.useState(0);
  const [optimistic, setOptimistic] = React.useOptimistic(state);
  settleOn = setState;
  swipe = () => setOptimistic(100);
  React.useInsertionEffect(() => {
    if (phase === 'ended') seen = [...seen, optimistic];
  }, [optimistic]);
  return React.createElement('p', {value: optimistic});
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));
const shown = () => root.container.children[0].value as number;
const isRunning = () => (host.browser.runningGestures as Array<object>).length > 0;

/** The next gesture starts when the last one is over. */
export const start = () => {
  if (starts === limit || phase === 'active' || !world.idle) return;
  starts++;
  phase = 'active';
  isCommitted = false;
  seen = [];
  timeline.currentTime = 0;
  dispatch('continuous', () => {
    stop = React.unstable_startGestureTransition(timeline, () => swipe());
  });
};

export const move = (position: 0 | 100) => {
  if (phase === 'active') timeline.currentTime = position;
};

export const end = (hasAction: boolean) => {
  if (phase !== 'active') return;
  phase = 'ended';
  isCommitted = timeline.currentTime === 100 && isRunning();
  if (hasAction) count++;
  dispatch('discrete', () => {
    if (hasAction) React.startTransition(() => settleOn(count));
    stop();
  });
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 5 | 6) => {
  world.runTask(0, reads);
};

/** The screen shows the gesture only after it ended past the middle. */
export const showsTheGestureOnlyAfterwards = () =>
  shown() !== 100 || (phase === 'ended' && isCommitted);

/** A gesture that commits shows its end state once, before what comes next. */
export const commitsBeforeReverting = () =>
  phase !== 'ended' ||
  !world.idle ||
  seen.join() === (isCommitted ? `100,${count}` : seen.filter(value => value !== 100).join());

/** The view transition stops with the gesture. */
export const stopsTheTransition = () => phase === 'active' || !world.idle || !isRunning();

/** @alwaysEventually */
export const finishes = () => world.idle && shown() === count;

/** @refines ./GestureCommit.tla */
export const refinesGestureCommit = () => ({
  phase,
  count,
  shown: shown(),
  due: isCommitted && !seen.includes(100),
});
