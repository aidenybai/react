// @mutant react-reconciler/src/ReactFiberHooks.js ::       refObject.current = null; =>       (refObject.current);
// @mutant react-reconciler/src/ReactFiberHooks.js :: if (typeof refCleanup === 'function') { => if (false) {
/**
 * `useImperativeHandle`: "`createHandle`: A function that takes no arguments
 * and returns the ref handle you want to expose." "If a re-render resulted in a
 * change to some dependency [...] the newly created handle will be assigned to
 * the ref." A tree that is gone or hidden has no handle.
 */
import {createRoot, dispatch, flushSync, React, world} from '../../src/reconciler.ts';

const limit = 2;
let events = 0;
const wanted = {version: 0, mode: 'visible' as 'visible' | 'hidden' | 'gone', isCallback: false};
type Handle = {version: number};
const object: {current: Handle | null} = {current: null};
let called: Handle | null = null;
let isBalanced = true;
let created = 0;
/** What an effect of the parent found, which runs after those of its children. */
let found: number | null = 0;

const callback = (handle: Handle) => {
  if (called !== null) isBalanced = false;
  called = handle;
  return () => {
    if (called !== handle) isBalanced = false;
    called = null;
  };
};
const Child = ({version, isCallback}: {version: number; isCallback: boolean}) => {
  React.useImperativeHandle(
    isCallback ? callback : object,
    () => {
      created++;
      return {version};
    },
    [version],
  );
  return React.createElement('i', {value: version});
};
let set: (state: typeof wanted) => void = () => {};
const App = () => {
  const [state, setState] = React.useState({...wanted});
  set = setState;
  React.useLayoutEffect(() => {
    found = (called ?? object.current)?.version ?? null;
  });
  return state.mode === 'gone'
    ? null
    : React.createElement(React.Activity, {mode: state.mode}, React.createElement(Child, state));
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));

const send = (how: 'click' | 'transition') => {
  events++;
  const state = {...wanted};
  dispatch(how === 'click' ? 'discrete' : 'default', () =>
    how === 'transition' ? React.startTransition(() => set(state)) : set(state),
  );
};
export const update = (how: 'click' | 'transition') => {
  if (events === limit) return;
  wanted.version++;
  send(how);
};
export const setMode = (mode: 'visible' | 'hidden' | 'gone', how: 'click' | 'transition') => {
  if (events === limit || mode === wanted.mode) return;
  wanted.mode = mode;
  send(how);
};
/** The ref changes to a function, or back to an object. */
export const changeRef = () => {
  if (events === limit) return;
  wanted.isCallback = !wanted.isCallback;
  send('click');
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 5) => {
  world.runTask(0, reads);
};

const handles = () => [object.current, called].filter(handle => handle !== null);
const shown = () =>
  root.container.children.find(({hidden}) => hidden !== true)?.value as number | undefined;

/** Whoever sees the child has its handle, and nobody else. */
export const isInStep = () =>
  handles()
    .map(({version}) => version)
    .join() === (shown() === undefined ? '' : String(shown()));

/** "If you return a cleanup function from the ref callback", React calls it before the next one. */
export const cleansUp = () => isBalanced;

export const parentsFindIt = () => found === (shown() ?? null);

/** Without a change there is no new handle. */
export const createsOnlyWhatChanged = () => created <= events + 1;

/** @alwaysEventually */
export const finishes = () =>
  world.idle && shown() === (wanted.mode === 'visible' ? wanted.version : undefined);

/** @refines ./Handles.tla */
export const refinesHandles = () => ({
  version: wanted.version,
  visible: shown() !== undefined,
  shown: shown() ?? 0,
  hasHandle: handles().length > 0,
  handle: handles()[0]?.version ?? 0,
});
