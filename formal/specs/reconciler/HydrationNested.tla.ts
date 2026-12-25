// @mutant react-reconciler/src/ReactFiberLane.js :: if ((bumpedLane & (root.suspendedLanes | renderLanes)) !== NoLane) { => if (bumpedLane !== NoLane) {
/**
 * A `Suspense` boundary of the server inside another one, each with its own
 * code, with renders that yield. React hydrates from the outside to the
 * inside, whatever the user points at.
 */
import {hydrate, serverBoundary, serverNode} from '../../src/reconciler-hydration.ts';
import {dispatch, React, Reconciler, world} from '../../src/reconciler.ts';

type Part = 'outer' | 'inner';
const parts: Array<Part> = ['outer', 'inner'];
let events = 0;
let updates = 0;
let urgent = 0;
let loaded: Array<Part> = [];
const load: Record<Part, () => void> = {outer: () => {}, inner: () => {}};
const code = {
  outer: new Promise<void>(resolve => {
    load.outer = resolve;
  }),
  inner: new Promise<void>(resolve => {
    load.inner = resolve;
  }),
};

let set: (count: number) => void = () => {};
const Content = ({part, count}: {part: Part; count: number}) => {
  React.use(code[part]);
  return [
    React.createElement(part, {key: 'p', value: count}),
    part === 'outer'
      ? React.createElement(
          React.Suspense,
          {key: 's', fallback: React.createElement('inner fallback', null)},
          React.createElement(Content, {part: 'inner', count}),
        )
      : null,
  ];
};
const App = () => {
  const [count, setCount] = React.useState(0);
  set = setCount;
  return [
    React.createElement('b', {key: 'b', value: count}),
    React.createElement(
      React.Suspense,
      {key: 's', fallback: React.createElement('outer fallback', null)},
      React.createElement(Content, {part: 'outer', count}),
    ),
  ];
};
const nodes = {outer: serverNode('outer', 0), inner: serverNode('inner', 0)};
const inner = serverBoundary('suspense', [nodes.inner]);
const outer = serverBoundary('suspense', [nodes.outer, ...inner]);
const boundaries = {outer: outer[0], inner: inner[0]};
const {container, errors, findBoundary} = hydrate(React.createElement(App, null), [
  serverNode('b', 0),
  ...outer,
]);

/** An update needs the shell, so it comes after that. */
export const update = (how: 'click' | 'transition') => {
  if (events === 1 || container.children[0].hydrated !== true) return;
  events++;
  updates++;
  if (how === 'click') urgent++;
  dispatch(how === 'click' ? 'discrete' : 'default', () =>
    how === 'transition' ? React.startTransition(() => set(1)) : set(1),
  );
};

/** React DOM finds the innermost boundary that React knows, which may be the outer one. */
export const clickOnInner = () => {
  const fiber = findBoundary(boundaries.inner) ?? findBoundary(boundaries.outer);
  if (events === 1 || fiber === null) return;
  events++;
  dispatch('discrete', () => Reconciler.attemptSynchronousHydration(fiber));
};

/** @fair */
export const respond = (part: 'outer' | 'inner') => {
  if (loaded.includes(part)) return;
  loaded = parts.filter(other => other === part || loaded.includes(other));
  load[part]();
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 5) => {
  world.runTask(0, reads);
};

/**
 * Tasks are much shorter than the timers of React, so they go first.
 *
 * @fair
 */
export const fireTimer = () => {
  if (world.tasks.length === 0) world.runTimer();
};

const find = (type: string) =>
  container.children.find(node => node.type === type && node.hidden !== true);
const shownCount = () => container.children[0].value as number;

/** What is on the screen has the same props everywhere. */
export const neverTears = () =>
  parts.every(part => find(part) === undefined || find(part)!.value === shownCount());

/** A fallback stands in for its content, and only an urgent update shows one. */
export const isComplete = () => {
  const has = (type: string) => find(type) !== undefined;
  if (has('outer') === has('outer fallback')) return false;
  if (has('outer') ? has('inner') === has('inner fallback') : has('inner')) return false;
  return urgent > 0 || (has('outer') && has('inner'));
};

export const reusesTheNodes = () =>
  urgent > 0 || (errors.length === 0 && parts.every(part => find(part) === nodes[part]));

/** @alwaysEventually */
export const finishes = () =>
  world.idle && shownCount() === updates && parts.every(part => getState(part) === 'client');

const getState = (part: Part) => {
  const node = find(part);
  if (node === undefined) return find(`${part} fallback`) === undefined ? 'none' : 'fallback';
  return node === nodes[part] && node.hydrated !== true ? 'server' : 'client';
};

/** @refines ./HydrationNested.tla */
export const refinesHydrationNested = () => ({
  updates,
  urgent: urgent > 0,
  loaded: new Set(loaded),
  shown: shownCount(),
  content: {outer: getState('outer'), inner: getState('inner')},
});
