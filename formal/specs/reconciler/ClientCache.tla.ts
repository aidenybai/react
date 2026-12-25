// @mutant react-reconciler/src/ReactFiberClientCache.js :: storeCacheEntry(lanes, held, fn, args, false, value); => (value);
// @mutant react-reconciler/src/ReactFiberLane.js :: if (lane !== null && --lane.holds === 0) { => if (false) {
/**
 * `React.cache` on the client, which only the experimental build has. All that
 * renders in one update shares its results, and an update that starts when
 * nothing else is pending computes them anew.
 */
import {createRoot, dispatch, flushSync, React, world} from '../../src/reconciler-experimental.ts';

const limit = 2;
let updates = 0;
/** What the server would answer. */
let version = 0;
/** The answer at the time of the last update that started without other work. */
let fresh = 0;
const read = React.cache((_key: string) => version);

const Reader = ({name}: {name: string}) =>
  React.createElement('i', {value: `${name}${read('key')}`});
let refresh: (count: number) => void = () => {};
const App = () => {
  const [count, setCount] = React.useState(0);
  refresh = setCount;
  return [
    React.createElement(Reader, {key: 'a', name: `a${count}:`}),
    React.createElement(Reader, {key: 'b', name: `b${count}:`}),
  ];
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));

export const change = () => {
  if (version === limit) return;
  version++;
};

export const update = (how: 'click' | 'transition') => {
  if (updates === limit) return;
  updates++;
  if (world.idle) fresh = version;
  dispatch(how === 'click' ? 'discrete' : 'default', () =>
    how === 'transition' ? React.startTransition(() => refresh(updates)) : refresh(updates),
  );
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 5 | 7) => {
  world.runTask(0, reads);
};

const shown = () =>
  root.container.children.map(({value}: any) => (value as string).slice(1).split(':').map(Number));

/** All readers of a screen have the same result. */
export const neverTears = () => shown()[0].join() === shown()[1].join();

/** The result isn't older than the update. */
export const isFresh = () => !world.idle || shown()[0][1] >= fresh;

/** @alwaysEventually */
export const finishes = () => world.idle && shown()[0][0] === updates;

/** @refines ./ClientCache.tla */
export const refinesClientCache = () => ({
  version,
  updates,
  fresh,
  shown: shown()[0][0],
  first: shown()[0][1],
  second: shown()[1][1],
});
