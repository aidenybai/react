// @mutant react-reconciler/src/ReactFiberCommitWork.js :: attachContextPreservingListener(wakeable, retry); => void retry;
// @mutant react-reconciler/src/ReactFiberSuspenseContext.js :: if (prevState !== null) { => if (true) {
import {
  atPriority,
  createRoot,
  Data,
  flushSync,
  React,
  SYNC,
  world,
  type HostNode,
} from '../../src/tree.ts';

const limit = 2;
world.yields = 1;
const {createElement} = React;

/** The data of each version. The model loads it, in any order. */
const data = [0, 1, 2].map(() => new Data<number>());
data[0].resolve(0);
/** The versions whose data the content asked for. */
let requested: ReadonlyArray<number> = [0];
let last = 0;
let urgent = 0;
let setVersion: (version: number) => void = () => {};

const Content = React.memo(() => {
  const [version, set] = React.useState(0);
  setVersion = set;
  if (!requested.includes(version)) requested = [...requested, version];
  return createElement('content', {value: React.use(data[version] as any)});
});

const root = createRoot();
flushSync(() =>
  root.render(
    createElement(
      React.Suspense,
      {fallback: createElement('fallback', null)},
      createElement(Content as any, null),
    ),
  ),
);
world.settle();
const content = root.container.children[0];

export const update = (isUrgent: boolean) => {
  if (last === limit) return;
  last++;
  if (isUrgent) urgent = last;
  // To bound the states, the last update is the one that interrupts, and is not interrupted.
  if (last === limit) world.yields = 0;
  world.event(() => {
    if (isUrgent) atPriority(SYNC, () => setVersion(last));
    else React.startTransition(() => setVersion(last));
  });
};

/** @fair */
export const load = (version: 1 | 2) => {
  if (version <= last) data[version].resolve(version);
};

/** @fair */
export const run = () => {
  world.runTask();
};

/** Interrupts a render after its first component. */
export const runUntilPaint = () => {
  world.runTask(0, 6);
};

/** @fair */
export const runTimer = () => {
  world.runTimer();
};

const isShown = (type: string) =>
  root.container.children.some((node: HostNode) => node.type === type && !node.hidden);

/** The content is never removed, so it keeps its state. */
export const keepsTheContent = () => root.container.children.includes(content);

export const showsOneOfTheTwo = () => isShown('content') !== isShown('fallback');

/** @eventuallyAlways */
export const asksForTheLastVersion = () => requested.includes(last);

/** @refines ./SuspenseReveal.tla */
export const refinesSuspenseReveal = () => ({
  last,
  urgent,
  loaded: new Set(
    data.map((_, version) => version).filter(version => data[version].status === 'fulfilled'),
  ),
  version: content.value,
  isHidden: content.hidden,
});
