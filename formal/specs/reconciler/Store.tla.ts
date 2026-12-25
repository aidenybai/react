// @mutant react-reconciler/src/ReactFiberHooks.js ::     if (checkIfSnapshotChanged(inst)) { =>     if (false) {
// @mutant react-reconciler/src/ReactFiberWorkLoop.js :: !isRenderConsistentWithExternalStores(finishedWork) => false
import {createRoot, dispatch, flushSync, React, world} from '../../src/reconciler.ts';

const limit = 2;
let store = 0;
let toggles = 0;
const wanted = {second: false, others: false};
const names = ['first', 'second', 'third'] as const;
type Name = (typeof names)[number];
let listeners: Array<{name: Name; listener: () => void}> = [];
const subscribeAs = (name: Name) => (listener: () => void) => {
  const entry = {name, listener};
  listeners = [...listeners, entry];
  return () => {
    listeners = listeners.filter(other => other !== entry);
  };
};
const subscribe = {
  first: subscribeAs('first'),
  second: subscribeAs('second'),
  third: subscribeAs('third'),
};
const toggled = {second: false, others: false};
let toggle: (what: keyof typeof toggled) => void = () => {};

const Reader = ({name}: {name: Name}) => {
  const value = React.useSyncExternalStore(subscribe[name], () => store);
  return React.createElement('i', {value: `${name} ${value}`});
};
const App = () => {
  const [isShown, setIsShown] = React.useState(toggled);
  toggle = what => setIsShown((old: typeof toggled) => ({...old, [what]: !old[what]}));
  return [
    isShown.others ? React.createElement(Reader, {key: 1, name: 'first'}) : null,
    isShown.second ? React.createElement(Reader, {key: 2, name: 'second'}) : null,
    isShown.others ? React.createElement(Reader, {key: 3, name: 'third'}) : null,
  ];
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));

export const change = (how: 'click' | 'transition') => {
  if (store === limit || store + toggles === 3) return;
  const write = () => {
    store++;
    for (const {listener} of listeners) listener();
  };
  dispatch(how === 'click' ? 'discrete' : 'default', () =>
    how === 'transition' ? React.startTransition(write) : write(),
  );
};

/** Without a subscribed reader, a change of the store in the middle of a render tells React nothing. */
export const toggleReaders = (what: 'second' | 'others', how: 'click' | 'transition') => {
  if (toggles === limit || store + toggles === 3) return;
  toggles++;
  wanted[what] = !wanted[what];
  dispatch(how === 'click' ? 'discrete' : 'default', () =>
    how === 'transition' ? React.startTransition(() => toggle(what)) : toggle(what),
  );
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 5 | 7) => {
  world.runTask(0, reads);
};

/** What each reader on the screen shows. */
const screen = () =>
  new Map(
    root.container.children.map(({value}: any) => [
      value.split(' ')[0],
      Number(value.split(' ')[1]),
    ]),
  );

/** "If the store changed during a transition, React restarts that update as blocking", so none differ. */
export const neverTears = () => new Set(screen().values()).size <= 1;

/** A new reader subscribes in an effect after the commit. From then on it is never late. */
export const showsTheStore = () =>
  [...screen()].every(
    ([reader, value]) => value === store || !listeners.some(({name}) => name === reader),
  );

export const showsTheRightReaders = () =>
  !world.idle ||
  (screen().has('second') === wanted.second && screen().has('first') === wanted.others);

/** @alwaysEventually */
export const finishes = () => world.idle;

/** @refines ./Store.tla */
export const refinesStore = () => ({
  store,
  shown: Object.fromEntries(screen()),
  busy: !world.idle,
});
