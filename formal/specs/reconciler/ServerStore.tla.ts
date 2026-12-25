// @mutant react-reconciler/src/ReactFiberHydrationContext.js :: return isHydrating; => return false;
/**
 * `getServerSnapshot`: "A function that returns the initial snapshot of the
 * data in the store. It will be used only during server rendering and during
 * hydration of server-rendered content on the client." The store has already
 * changed when the page hydrates.
 */
import {hydrate, serverBoundary, serverNode} from '../../src/reconciler-hydration.ts';
import {dispatch, React, world} from '../../src/reconciler.ts';

const limit = 3;
/** The server had 0. */
let store = 1;
type Name = 'shell' | 'first' | 'second';
let listeners: Array<{name: Name; listener: () => void}> = [];
const subscribeAs = (name: Name) => (listener: () => void) => {
  const entry = {name, listener};
  listeners = [...listeners, entry];
  return () => {
    listeners = listeners.filter(other => other !== entry);
  };
};
const subscribe = {
  shell: subscribeAs('shell'),
  first: subscribeAs('first'),
  second: subscribeAs('second'),
};
const Reader = ({name}: {name: Name}) => {
  const value = React.useSyncExternalStore(
    subscribe[name],
    () => store,
    () => 0,
  );
  return React.createElement(name, {value});
};
const App = () => [
  React.createElement(Reader, {key: 'shell', name: 'shell'}),
  React.createElement(
    React.Suspense,
    {key: 's', fallback: React.createElement('u', null)},
    React.createElement(Reader, {name: 'first'}),
    React.createElement(Reader, {name: 'second'}),
  ),
];
const nodes = {
  shell: serverNode('shell', 0),
  first: serverNode('first', 0),
  second: serverNode('second', 0),
};
const {container, errors} = hydrate(React.createElement(App, null), [
  nodes.shell,
  ...serverBoundary('suspense', [nodes.first, nodes.second]),
]);

export const change = (how: 'click' | 'transition') => {
  if (store === limit) return;
  const write = () => {
    store++;
    for (const {listener} of listeners) listener();
  };
  dispatch(how === 'click' ? 'discrete' : 'default', () =>
    how === 'transition' ? React.startTransition(write) : write(),
  );
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 4 | 6) => {
  world.runTask(0, reads);
};

/** "Make sure that `getServerSnapshot` returns the same exact data": then hydration finds what it expects. */
export const reusesTheNodes = () =>
  errors.length === 0 &&
  Object.values(nodes).every(node => container.children.includes(node) && node.hidden !== true);

/** A component of the server page shows its data until React has hydrated it. */
const isLive = (name: Name) => listeners.some(other => other.name === name);
export const showsTheStore = () =>
  Object.values(nodes).every(({type, value}) => !isLive(type as Name) || value === store);

export const boundaryNeverTears = () => nodes.first.value === nodes.second.value;

/** @alwaysEventually */
export const finishes = () =>
  world.idle && listeners.length === 3 && Object.values(nodes).every(({value}) => value === store);

/** @refines ./ServerStore.tla */
export const refinesServerStore = () => ({
  store,
  value: {shell: nodes.shell.value, content: nodes.first.value},
  live: {shell: isLive('shell'), content: isLive('first')},
});
