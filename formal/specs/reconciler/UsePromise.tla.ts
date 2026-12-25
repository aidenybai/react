// @mutant react-reconciler/src/ReactFiberThenable.js :: rejectedThenable.reason = error; => (error);
// @mutant react-reconciler/src/ReactFiberThenable.js :: fulfilledThenable.value = fulfilledValue; => (fulfilledValue);
/**
 * `use` with promises that are pending, settled, or marked with a `status`:
 * "if `status` is 'fulfilled', React reads `value` synchronously without
 * suspending". "Rejected Promises propagate to the nearest Error Boundary."
 */
import {Component, createRoot, dispatch, flushSync, React, world} from '../../src/reconciler.ts';

type Page = 'home' | 'marked bad' | 'good' | 'bad' | 'late';
const pages: Array<Page> = ['home', 'marked bad', 'good', 'bad', 'late'];

const limit = 2;
let updates = 0;
let urgent = 0;
let wanted: Page = 'home';
let asked: Array<Page> = ['home'];
let lateResult: 'none' | 'value' | 'error' = 'none';
let settleLate: {resolve: (value: string) => void; reject: (error: Error) => void};
let go: (page: Page) => void = () => {};

const mark = (promise: Promise<string>, fields: object) => {
  promise.catch(() => {});
  return Object.assign(promise, fields);
};
const badError = new Error('marked bad');
const data: Record<Page, Promise<string>> = {
  home: mark(Promise.resolve('home'), {status: 'fulfilled', value: 'home'}),
  'marked bad': mark(Promise.reject(badError), {status: 'rejected', reason: badError}),
  good: Promise.resolve('good'),
  bad: mark(Promise.reject(new Error('bad')), {}),
  late: mark(
    new Promise((resolve, reject) => {
      settleLate = {resolve, reject};
    }),
    {},
  ),
};
const suffix = Promise.resolve('!');
let wrongMemo = false;

const Body = ({page}: {page: Page}) => {
  // React runs a component again from the start when a promise settles, with what it had so far.
  const memo = React.useMemo(() => ({page}), [page]);
  const value = React.use(data[page]);
  if (memo.page !== page) wrongMemo = true;
  return React.createElement('i', {value: page === 'good' ? value + React.use(suffix) : value});
};
class Boundary extends Component<{children?: any}, {error: Error | null}> {
  state = {error: null as Error | null};
  static getDerivedStateFromError(error: Error) {
    return {error};
  }
  render() {
    return this.state.error === null
      ? this.props.children
      : React.createElement('s', {value: this.state.error.message});
  }
}
const App = () => {
  const [page, setPage] = React.useState('home' as Page);
  go = setPage;
  return [
    React.createElement('b', {key: 'b', value: page}),
    React.createElement(
      Boundary,
      {key: page},
      React.createElement(
        React.Suspense,
        {fallback: React.createElement('u', {value: 'fallback'})},
        React.createElement(Body, {page}),
      ),
    ),
  ];
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));

export const goTo = (page: Page, how: 'click' | 'transition') => {
  if (updates === limit || page === wanted) return;
  updates++;
  if (how !== 'transition') urgent++;
  wanted = page;
  asked = pages.filter(other => other === page || asked.includes(other));
  dispatch(how === 'click' ? 'discrete' : 'default', () =>
    how === 'transition' ? React.startTransition(() => go(page)) : go(page),
  );
};

/**
 * It settles after someone asked for it. The other pages have promises that settled before.
 *
 * @fair
 */
export const settle = (result: 'value' | 'error') => {
  if (lateResult !== 'none' || !asked.includes('late')) return;
  lateResult = result;
  if (result === 'value') settleLate.resolve('late');
  else settleLate.reject(new Error('late'));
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

const shown = () => {
  const nodes = root.container.children.filter(({hidden}) => hidden !== true);
  const [first, second] = nodes as any;
  return {page: first.value as Page, type: second.type as string, value: second.value as string};
};

export const showsItsOwnResult = () => {
  const {page, type, value} = shown();
  return type === 'u' || value === (page === 'good' ? 'good!' : page);
};

export const keepsMemoOfAttempt = () => !wrongMemo;

/** A boundary reports its error once. React may recover from it when another update comes. */
export const reportsOnce = () =>
  root.errors.every(({kind}) => kind !== 'uncaught') &&
  root.errors.filter(({kind}) => kind === 'caught').length <= updates;

/**
 * "If it already resolved, we can unwrap it in a microtask without showing a fallback": a
 * transition does so. An urgent update has no time for it.
 */
export const settledPromisesShowNoFallback = () => {
  const {page, type} = shown();
  return type !== 'u' || page === 'late' || urgent > 0;
};

/** @alwaysEventually */
export const finishes = () => {
  const {page, type} = shown();
  return world.idle && page === wanted && type !== 'u';
};

/** @refines ./UsePromise.tla */
export const refinesUsePromise = () => {
  const {page, type} = shown();
  const messages = root.errors.map(({error}) => (error as Error).message);
  return {
    asked: new Set(asked),
    result: {
      home: 'value',
      'marked bad': 'error',
      good: 'value',
      bad: 'error',
      late: lateResult,
    },
    page,
    body: {i: 'value', s: 'error', u: 'fallback'}[type],
    reported: new Set(pages.filter(name => messages.includes(name))),
  };
};
