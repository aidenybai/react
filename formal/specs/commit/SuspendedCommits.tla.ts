// @mutant react-reconciler/src/ReactFiberWorkLoop.js :: if (schedulePendingCommit !== null) { => if (false) {
import {createRoot, flushSync, Host, React, world} from '../../src/commit-stable.ts';

/**
 * An `<img>` that gets a new source with each update. A commit waits for the image if it is in a
 * `<ViewTransition>`, which the host doesn't animate here.
 */
const limit = 2;
let shown = 0;
let wanted = 0;
let urgent: ReadonlySet<number> = new Set();
let loaded: ReadonlySet<number> = new Set([0]);
/** The commits that `observe` has not taken. */
let commits: Array<number> = [];

for (let version = 1; version <= limit; version++) Host.host.pending.add(version);
const App = ({version}: {version: number}) =>
  React.createElement(
    React.Suspense,
    {fallback: 'fallback'},
    React.createElement(
      React.ViewTransition,
      null,
      React.createElement('img', {value: version, wait: version}),
    ),
  );
const root = createRoot();
flushSync(() => root.render(React.createElement(App, {version: 0})));
world.settle();
const read = () => root.container.children.map(node => (node.hidden ? -1 : node.value));
let previous = 0;
Host.host.afterCommit = () => {
  const version = read()[0];
  if (version !== previous) commits.push(version);
  previous = version;
};

const isBusy = () => commits.length > 0;

export const update = (priority: 'transition' | 'sync') => {
  if (isBusy() || wanted === limit) return;
  wanted++;
  const render = () => root.render(React.createElement(App, {version: wanted}));
  if (priority === 'sync') urgent = new Set([...urgent, wanted]);
  world.event(() => (priority === 'sync' ? flushSync(render) : React.startTransition(render)));
};

/** @fair */
export const load = (version: 1 | 2) => {
  if (isBusy() || loaded.has(version)) return;
  loaded = new Set([...loaded, version]);
  Host.host.pending.delete(version);
  world.event(() => Host.flushSuspendedCommits());
};

/** @fair */
export const run = () => {
  if (!isBusy()) world.runTask();
};

export const runUntilPaint = () => {
  if (!isBusy()) world.runTask(0, 6);
};

/** @fair */
export const runTimer = () => {
  if (!isBusy() && world.tasks.length === 0) world.runTimer();
};

/** @fair */
export const observe = () => {
  shown = commits.shift() ?? shown;
};

/** The image stays on the screen, instead of the fallback of the boundary. */
export const keepsTheScreen = () => read().length === 1 && read()[0] !== -1;

/** @refines ./SuspendedCommits.tla */
export const refinesSuspendedCommits = () => ({shown, wanted, urgent, loaded});
