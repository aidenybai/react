// @mutant react-reconciler/src/ReactFiberWorkLoop.js :: pingSuspendedRoot.bind(null, root, wakeable, lanes) => Function.prototype
// @mutant react-reconciler/src/ReactFiberThenable.js :: fulfilledThenable.value = fulfilledValue; => (fulfilledValue);
import {createRoot, dispatch, flushSync, React, world} from '../../src/reconciler.ts';

type Page = 'home' | 'list' | 'item';
const pages: Array<Page> = ['home', 'list', 'item'];

const limit = 2;
let updates = 0;
let wanted: Page = 'home';
let asked: Array<Page> = ['home'];
let loaded: Array<Page> = ['home'];
let go: (page: Page) => void = () => {};
const resolves: Partial<Record<Page, (page: Page) => void>> = {};
const load = (page: Page) =>
  new Promise<Page>(resolve => {
    resolves[page] = resolve;
  });
// React reads a promise with this status at once, so the first page needs no fallback.
const first = Object.assign(Promise.resolve('home' as Page), {status: 'fulfilled', value: 'home'});
const data = {home: first, list: load('list'), item: load('item')};

const Body = ({page}: {page: Page}) => React.createElement('i', {value: React.use(data[page])});
const App = () => {
  const [page, setPage] = React.useState('home' as Page);
  go = setPage;
  return [
    React.createElement('b', {key: 'b', value: page}),
    React.createElement(
      React.Suspense,
      {key: 's', fallback: React.createElement('u', {value: 'fallback'})},
      React.createElement(Body, {page}),
    ),
  ];
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));

/** The pages differ in their name only, so clicks on one of them are enough. */
export const goTo = (page: 'list' | 'item', how: 'click' | 'transition') => {
  if (updates === limit || (page === 'item' && how === 'click')) return;
  updates++;
  wanted = page;
  asked = pages.filter(other => other === page || asked.includes(other));
  dispatch(how === 'click' ? 'discrete' : 'default', () =>
    how === 'transition' ? React.startTransition(() => go(page)) : go(page),
  );
};

/**
 * Data comes after a page asked for it. `UsePromise` has data that is there before.
 *
 * @fair
 */
export const respond = (page: 'list' | 'item') => {
  if (loaded.includes(page) || !asked.includes(page)) return;
  loaded = pages.filter(other => other === page || loaded.includes(other));
  resolves[page]!(page);
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 7) => {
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

const base = () => root.container.children[0].value as Page;
const body = () => root.container.children.find(({type}: any) => type === 'i')!;
const hasFallback = () => root.container.children.some(({type}: any) => type === 'u');

/** The fallback stands in for the page, never next to it. */
export const showsOne = () => (body().hidden === true) === hasFallback();

/** @alwaysEventually */
export const finishes = () => world.idle && !hasFallback() && body().value === wanted;

/** @refines ./Suspense.tla */
export const refinesSuspense = () => ({
  wanted,
  asked: new Set(asked),
  base: base(),
  shown: body().value as Page,
  hidden: hasFallback(),
  loaded: new Set(loaded),
});
