// @mutant react-reconciler/src/ReactFiberGestureScheduler.js :: if (rangeStart < rangeEnd) { => if (true) {
// @mutant react-reconciler/src/ReactFiberGestureScheduler.js :: root.pendingGestures = nextGesture; => root.pendingGestures = null;
/**
 * Two gestures at a time, each on its own timeline and in its own direction.
 * Each one that ends past its middle commits its end state, one after the
 * other: "range: [...] `rangeStart` and `rangeEnd`" say where a gesture starts
 * and where it goes to.
 */
import {
  createRoot,
  dispatch,
  flushSync,
  host,
  React,
  world,
} from '../../src/reconciler-experimental.ts';

type Name = 'first' | 'second';
const names: Array<Name> = ['first', 'second'];
type Phase = 'none' | 'active' | 'ended';
let phase: Record<Name, Phase> = {first: 'none', second: 'none'};
/** The gestures that ended past the middle while their view transition ran. */
let committed: Array<Name> = [];
const makeTimeline = () => ({currentTime: 0, animate: () => () => {}});
const timelines = {first: makeTimeline(), second: makeTimeline()};
const stop: Record<Name, () => void> = {first: () => {}, second: () => {}};
let firstGoesBack = false;
let swipe: (name: Name | 'none') => void = () => {};
/** The states that the screen had, in order. */
let seen: Array<string> = [];

const App = () => {
  const [name, setName] = React.useOptimistic('none');
  swipe = setName;
  React.useInsertionEffect(() => {
    seen = [...seen, name];
  }, [name]);
  return React.createElement('p', {value: name});
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));
seen = [];
const shown = () => root.container.children[0].value as Name | 'none';
const isRunning = (name: Name) =>
  (host.browser.runningGestures as Array<object>).includes(timelines[name]);

const isHead = (name: Name) => name === 'first' || phase.first === 'ended';

/** The second gesture goes the other way than the first. */
export const start = (name: 'first' | 'second', goesBack: boolean) => {
  if (phase[name] !== 'none') return;
  if (name === 'second' && (phase.first === 'none' || goesBack === firstGoesBack)) return;
  if (name === 'first') firstGoesBack = goesBack;
  phase = {...phase, [name]: 'active'};
  const range = goesBack ? {rangeStart: 100, rangeEnd: 0} : {rangeStart: 0, rangeEnd: 100};
  timelines[name].currentTime = range.rangeStart;
  dispatch('continuous', () => {
    stop[name] = React.unstable_startGestureTransition(timelines[name], () => swipe(name), range);
  });
};

/**
 * A gesture that others wait for, or the one after it, has to commit. Otherwise React forgets
 * what is left: repros/bugs/reconciler-gesture-end-forgets-transition.ts and
 * repros/bugs/reconciler-ended-gesture-stays-in-queue.ts.
 */
export const end = (name: 'first' | 'second', isPastTheMiddle: boolean) => {
  if (phase[name] !== 'active') return;
  const other = name === 'first' ? 'second' : 'first';
  const commits = isPastTheMiddle && isRunning(name);
  if (isHead(name) && (phase[other] === 'active' || shown() === other) && !commits) return;
  phase = {...phase, [name]: 'ended'};
  if (isPastTheMiddle) timelines[name].currentTime = 100 - timelines[name].currentTime;
  if (commits) committed = [...committed, name];
  dispatch('discrete', () => stop[name]());
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 5) => {
  world.runTask(0, reads);
};

const shownGestures = () => seen.filter(name => name !== 'none');

/** The screen shows a gesture only after it ended past the middle, once, in the order of the ends. */
export const commitsInOrder = () =>
  shownGestures().join() === committed.slice(0, shownGestures().length).join();

/** The gesture that goes on first has a view transition, and no gesture that is over. */
export const runsTheHead = () => {
  if (!world.idle) return true;
  const head = names.find(name => phase[name] === 'active');
  return names.every(name => isRunning(name) === (name === head));
};

/** @alwaysEventually */
export const finishes = () =>
  world.idle &&
  shownGestures().length === committed.length &&
  (shown() === 'none' || names.some(name => phase[name] === 'active'));

/** @refines ./GestureTwo.tla */
export const refinesGestureTwo = () => ({
  phase,
  due: new Set(committed.slice(shownGestures().length)),
  shown: shown(),
});
