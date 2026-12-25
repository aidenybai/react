// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: prev = root; => prev = null;
// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: didScheduleMicrotask = false; => didScheduleMicrotask = true;
// @mutant react-reconciler/src/ReactFiberLane.js :: root.pendingLanes = remainingLanes; => root.pendingLanes = NoLanes;
import {createRoot, dispatch, flushSync, React, show, world} from '../../src/reconciler.ts';

const limit = 2;
let events = 0;

const makeApp = () => {
  const root = createRoot();
  const app = {root, wanted: 0, set: (_value: number) => {}};
  const Child = ({value}: {value: number}) => React.createElement('i', {value});
  const App = () => {
    const [value, setValue] = React.useState(0);
    app.set = setValue;
    return React.createElement('p', {value}, React.createElement(Child, {value}));
  };
  flushSync(() => root.render(React.createElement(App, null)));
  return app;
};
const apps = {left: makeApp(), right: makeApp()};
type Name = keyof typeof apps;
type How = 'click' | 'default' | 'transition' | 'microtask';

const send = (name: Name, how: How) => {
  const app = apps[name];
  const value = ++app.wanted;
  if (how === 'transition') React.startTransition(() => app.set(value));
  else if (how === 'microtask') Promise.resolve().then(() => app.set(value));
  else app.set(value);
};

/** The roots are the same, so the first of these is always on the left one. */
export const update = (name: Name, how: How) => {
  if (events === limit || (events === 0 && name === 'right')) return;
  events++;
  dispatch(how === 'click' ? 'discrete' : 'default', () => send(name, how));
};

/** One event updates both roots. */
export const updateBoth = (
  left: 'click' | 'default' | 'transition',
  right: 'click' | 'default' | 'transition',
) => {
  if (events === limit) return;
  events++;
  dispatch(left === 'click' || right === 'click' ? 'discrete' : 'default', () => {
    send('left', left);
    send('right', right);
  });
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 6) => {
  world.runTask(0, reads);
};

const shownBy = (name: Name) => apps[name].root.container.children[0].value as number;

export const neverTears = () =>
  (['left', 'right'] as const).every(
    name => show(apps[name].root.container) === `<p ${shownBy(name)}><i ${shownBy(name)}></i></p>`,
  );

/** @alwaysEventually */
export const finishes = () =>
  world.idle && shownBy('left') === apps.left.wanted && shownBy('right') === apps.right.wanted;

/** @refines ./RootSchedule.tla */
export const refinesRootSchedule = () => ({
  wanted: {left: apps.left.wanted, right: apps.right.wanted},
  shown: {left: shownBy('left'), right: shownBy('right')},
  busy: !world.idle,
});
