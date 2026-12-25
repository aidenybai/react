// @mutant react-reconciler/src/ReactFiberLane.js :: if ((bumpedLane & (root.suspendedLanes | renderLanes)) !== NoLane) { => if (bumpedLane !== NoLane) {
// @mutant react-reconciler/src/ReactFiberLane.js :: lane = TransitionHydrationLane; => lane = NoLane;
/**
 * Updates and events that come before a `Suspense` boundary of the server is
 * hydrated. "This boundary has changed since the first render. This means that
 * we are now unable to hydrate it. We might still be able to hydrate it using
 * an earlier expiration time": React hydrates first, and then updates.
 */
import {hydrate, serverBoundary, serverNode} from '../../src/reconciler-hydration.ts';
import {dispatch, React, Reconciler, world} from '../../src/reconciler.ts';

const limit = 2;
let updates = 0;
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
    React.createElement(
      React.Suspense,
      {key: 's', fallback: React.createElement('u', {value: 'fallback'})},
      React.createElement(Content, {count}),
    ),
  ];
};

const content = serverNode('i', 0);
const [boundary, ...rest] = serverBoundary('suspense', [content]);
const {container, errors, findBoundary} = hydrate(React.createElement(App, null), [
  serverNode('b', 0),
  boundary,
  ...rest,
]);

/** An update needs the shell, so it comes after that. */
const isShellReady = () => container.children[0].hydrated === true;

export const update = (how: 'click' | 'transition') => {
  if (updates + events === limit || !isShellReady()) return;
  updates++;
  if (how !== 'transition') urgent++;
  const count = updates;
  dispatch(how === 'click' ? 'discrete' : 'default', () =>
    how === 'transition' ? React.startTransition(() => set(count)) : set(count),
  );
};

/** What React DOM does when an event has its target in the content that isn't hydrated. */
export const pointAt = (how: 'click' | 'hover' | 'focus') => {
  const fiber = findBoundary(boundary);
  if (events === 1 || updates === limit || fiber === null) return;
  events++;
  dispatch(how === 'click' ? 'discrete' : 'continuous', () => {
    if (how === 'click') Reconciler.attemptSynchronousHydration(fiber);
    else if (how === 'hover') Reconciler.attemptContinuousHydration(fiber);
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

const find = (type: string) => container.children.find((child: any) => child.type === type);
const shownCount = () => container.children[0].value as number;

/** The content of the server is never next to newer props. */
export const neverTears = () => {
  const shown = find('i');
  return shown === undefined || shown.hidden || shown.value === shownCount();
};

/** The page is complete at all times, unless an urgent update can't wait for the code. */
export const keepsTheContent = () => {
  const shown = find('i');
  const hasFallback = find('u') !== undefined;
  if (hasFallback === (shown !== undefined && !shown.hidden)) return false;
  return !hasFallback || urgent > 0;
};

/** The nodes of the server stay, and nothing goes wrong, unless such an update came too early. */
export const reusesTheNodes = () => urgent > 0 || (errors.length === 0 && find('i') === content);

/** @alwaysEventually */
export const finishes = () =>
  world.idle &&
  shownCount() === updates &&
  find('i')?.value === updates &&
  find('u') === undefined &&
  (find('i') !== content || content.hydrated === true);

/** @refines ./HydrationLanes.tla */
export const refinesHydrationLanes = () => {
  const isFromServer = find('i') === content && content.hydrated !== true;
  return {
    updates,
    urgent: urgent > 0,
    loaded: isLoaded,
    shown: shownCount(),
    content: find('u') !== undefined ? 'fallback' : isFromServer ? 'server' : 'client',
  };
};
