// @mutant react-reconciler/src/ReactFiberLane.js :: lane = IdleHydrationLane; => lane = NoLane;
/**
 * The same as `HydrationLanes` for an `Activity` of the server, with idle
 * updates and idle events. "Activity boundaries participate in Selective
 * Hydration", as `Suspense` does. An `Activity` has no fallback, so an urgent
 * update has to wait for the code too.
 */
import {hydrate, serverBoundary, serverNode} from '../../src/reconciler-hydration.ts';
import {dispatch, React, Reconciler, world} from '../../src/reconciler.ts';

const limit = 2;
let updates = 0;
/** The last update that wasn't idle. */
let waiting: 'none' | 'click' | 'transition' = 'none';
let urgent = 0;
let events = 0;
let isLoaded = false;
let load: () => void = () => {};
const code = new Promise<void>(resolve => {
  load = resolve;
});

let set: (count: number) => void = () => {};
const Content = ({count}: {count: number}) => {
  React.use(code);
  return React.createElement('i', {value: count});
};
const App = () => {
  const [count, setCount] = React.useState(0);
  set = setCount;
  return [
    React.createElement('b', {key: 'b', value: count}),
    React.createElement(React.Activity, {key: 'a'}, React.createElement(Content, {count})),
  ];
};
const content = serverNode('i', 0);
const [boundary, ...rest] = serverBoundary('activity', [content]);
const {container, errors, findBoundary} = hydrate(React.createElement(App, null), [
  serverNode('b', 0),
  boundary,
  ...rest,
]);

/**
 * An update needs the shell, so it comes after that. Before the code is there, a click and a
 * transition don't go together: repros/bugs/reconciler-activity-hydration-spins.ts.
 */
export const update = (how: 'click' | 'transition' | 'idle') => {
  if (updates + events === limit || container.children[0].hydrated !== true) return;
  if (!isLoaded && how !== 'idle' && waiting !== 'none' && waiting !== how) return;
  if (how !== 'idle') waiting = how;
  updates++;
  if (how === 'click') urgent++;
  const count = updates;
  dispatch(how === 'click' ? 'discrete' : how === 'idle' ? 'idle' : 'default', () =>
    how === 'transition' ? React.startTransition(() => set(count)) : set(count),
  );
};

/** What React DOM does when an event has its target in the content that isn't hydrated. */
export const pointAt = (how: 'click' | 'idle') => {
  const fiber = findBoundary(boundary);
  if (events === 1 || updates === limit || fiber === null) return;
  events++;
  dispatch(how === 'click' ? 'discrete' : 'idle', () => {
    if (how === 'click') Reconciler.attemptSynchronousHydration(fiber);
    else Reconciler.attemptHydrationAtCurrentPriority(fiber);
  });
};

/** @fair */
export const respond = () => {
  if (isLoaded) return;
  isLoaded = true;
  load();
};

/** @fair */
export const run = () => {
  world.runTask();
};

/**
 * Tasks are much shorter than the timers of React, so they go first.
 *
 * @fair
 */
export const fireTimer = () => {
  if (world.tasks.length === 0) world.runTimer();
};

const shown = () => container.children.filter(({type}) => type === 'i');
const isFromServer = () => shown()[0] === content && content.hydrated !== true;
const shownCount = () => container.children[0].value as number;

/** The page is complete at all times, and the content has the same props as the rest. */
export const neverTears = () =>
  shown().length === 1 && shown()[0].hidden !== true && shown()[0].value === shownCount();

/** The nodes of the server stay, unless an urgent update comes before they are hydrated. */
export const reusesTheNodes = () => errors.length === 0 && (urgent > 0 || shown()[0] === content);

/** @alwaysEventually */
export const finishes = () =>
  world.idle && shownCount() === updates && shown()[0].value === updates && !isFromServer();

/** @refines ./HydrationLanes.tla */
export const refinesHydrationLanes = () => ({
  updates,
  urgent: urgent > 0,
  loaded: isLoaded,
  shown: shownCount(),
  content: isFromServer() ? 'server' : 'client',
});
