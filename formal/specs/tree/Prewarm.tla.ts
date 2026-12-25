// @mutant react-reconciler/src/ReactFiberWorkLoop.js :: boundary.flags |= ScheduleRetry; => void 0;
import {
  createRoot,
  Data,
  flushSync,
  React,
  SYNC,
  atPriority,
  world,
  type HostNode,
} from '../../src/tree.ts';

/**
 * Two siblings that each read data of their own. The first one suspends, and
 * React still renders the other to start its request. No data has to come
 * for this: a slow first request never delays the second.
 */
const {createElement} = React;
const siblings = [1, 2] as const;
const data = siblings.map(() => new Data<number>());
let requested: ReadonlyArray<number> = [];
let how: 'none' | 'mount' | 'urgent' | 'transition' = 'none';
let show: () => void = () => {};

const Sibling = ({id}: {id: number}) => {
  if (!requested.includes(id)) requested = [...requested, id].sort();
  return createElement('sibling', {value: React.use(data[id - 1] as any)});
};
const App = ({isShown}: {isShown: boolean}) => {
  const [isOpen, open] = React.useState(isShown);
  show = () => open(true);
  return createElement(
    React.Suspense,
    {fallback: createElement('fallback', null)},
    isOpen ? siblings.map(id => createElement(Sibling, {key: id, id})) : createElement('old', null),
  );
};
const root = createRoot();
world.yields = 1;

export const start = (kind: 'mount' | 'urgent' | 'transition') => {
  if (how !== 'none') return;
  how = kind;
  if (kind === 'mount') {
    world.event(() => root.render(createElement(App, {isShown: true})));
    return;
  }
  flushSync(() => root.render(createElement(App, {isShown: false})));
  world.settle();
  world.event(() => {
    if (kind === 'urgent') atPriority(SYNC, () => show());
    else React.startTransition(() => show());
  });
};

/** Any data can come at any time, or never. */
export const load = (id: 1 | 2) => {
  if (requested.includes(id)) data[id - 1].resolve(id);
};

/** @fair */
export const run = () => {
  world.runTask();
};

/** Interrupts a render before the first of the siblings. */
export const runUntilPaint = () => {
  world.runTask(0, 6);
};

/**
 * Timers wait until no task is left, to bound the states.
 *
 * @fair
 */
export const runTimer = () => {
  if (world.idle) world.runTimer();
};

const isOnPage = (type: string) =>
  root.container.children.some((node: HostNode) => node.type === type && !node.hidden);

/** @eventuallyAlways */
export const asksForAll = () => how === 'none' || requested.length === siblings.length;

/** A transition keeps the old content, and no sibling shows before the others. */
export const showsWholeContent = () =>
  (how !== 'transition' || !isOnPage('fallback')) &&
  (!isOnPage('sibling') ||
    (data.every(({status}) => status === 'fulfilled') &&
      !isOnPage('fallback') &&
      !isOnPage('old')));
