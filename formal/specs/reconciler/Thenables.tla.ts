// @mutant react-reconciler/src/ReactFiberThenable.js :: switch ((thenable               ).status) { => switch (null) {
/**
 * `use` and actions with objects that have only a `then`. They call back at
 * once, in a microtask, or in an event of their own. The same holds as for
 * promises, and one that calls back at once needs no fallback.
 */
import {Component, createRoot, dispatch, flushSync, React, world} from '../../src/reconciler.ts';

type Page = 'home' | 'marked bad' | 'good' | 'bad' | 'late';
const pages: Array<Page> = ['home', 'marked bad', 'good', 'bad', 'late'];

let updates = 0;
let urgent = 0;
let wanted: Page = 'home';
let asked: Array<Page> = ['home'];
let lateResult: 'none' | 'value' | 'error' = 'none';
/** Actions so far, how many are done, and the one that runs. */
let actions = 0;
let done = 0;
let running: ReturnType<typeof makeLate> | null = null;
let act: Record<'hook' | 'state', (run: () => Thenable) => void>;
let go: (page: Page) => void = () => {};

type Thenable = PromiseLike<string>;
/** It calls back at once. */
const atOnce = (value: string | null, error: Error | null) =>
  ({
    then(resolve: (value: string) => void, reject: (error: Error) => void) {
      if (error === null) resolve(value!);
      else reject(error);
    },
  } as Thenable);
/** It calls back in a microtask. */
const soon = (value: string | null, error: Error | null) =>
  ({
    then(resolve: (value: string) => void, reject: (error: Error) => void) {
      Promise.resolve().then(() => (error === null ? resolve(value!) : reject(error)));
    },
  } as Thenable);
/** It calls back in the event that settles it, without a microtask, and from then on at once. */
const makeLate = () => {
  let settled: Thenable | null = null;
  let listeners: Array<Parameters<Thenable['then']>> = [];
  const settle = (result: Thenable) => {
    settled = result;
    for (const listener of listeners) result.then(...listener);
    listeners = [];
  };
  const thenable = {
    then(...listener: Parameters<Thenable['then']>) {
      if (settled === null) listeners.push(listener);
      else settled.then(...listener);
    },
  } as Thenable;
  return {thenable, settle};
};
const late = makeLate();
const data: Record<Page, Thenable> = {
  home: atOnce('home', null),
  'marked bad': atOnce(null, new Error('marked bad')),
  good: soon('good', null),
  bad: soon(null, new Error('bad')),
  late: late.thenable,
};
const suffix = atOnce('!', null);

const Body = ({page}: {page: Page}) => {
  const value = React.use(data[page]) as string;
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
  const [isPending, start] = React.useTransition();
  const [count, dispatchAction, isRunning] = React.useActionState(
    async (old: number, run: () => Thenable) => {
      await run();
      return old + 1;
    },
    0,
  );
  go = setPage;
  act = {
    hook: run => start(run as any),
    state: run => React.startTransition(() => dispatchAction(run)),
  };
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
    React.createElement('q', {key: 'q', value: isPending || isRunning}),
  ];
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));

export const goTo = (page: Page, how: 'click' | 'transition') => {
  if (updates === 1 || page === wanted) return;
  updates++;
  if (how !== 'transition') urgent++;
  wanted = page;
  asked = pages.filter(other => other === page || asked.includes(other));
  dispatch(how === 'click' ? 'discrete' : 'default', () =>
    how === 'transition' ? React.startTransition(() => go(page)) : go(page),
  );
};

/** @fair */
export const settle = (result: 'value' | 'error') => {
  if (lateResult !== 'none' || !asked.includes('late')) return;
  lateResult = result;
  const error = result === 'value' ? null : new Error('late');
  world.event(() => late.settle(atOnce('late', error)));
};

/** The page is about to show an error. */
const hasWaitingError = () => {
  const {page, type} = shown();
  return type === 'u' && (page === 'bad' || (page === 'late' && lateResult === 'error'));
};

/**
 * An action that returns such an object instead of a promise. Its pending state shows at once,
 * unless there is an error to show: repros/bugs/reconciler-error-waits-for-action.ts.
 */
export const doAction = (api: 'hook' | 'state', isLate: boolean) => {
  // An action goes with these two pages only, to have fewer states.
  if (actions === 1 || hasWaitingError() || (wanted !== 'home' && wanted !== 'late')) return;
  actions++;
  if (isLate) running = makeLate();
  else done++;
  const result = running?.thenable ?? atOnce('done', null);
  dispatch('discrete', () => act[api](() => result));
};

/** @fair */
export const finishAction = () => {
  const action = running;
  if (action === null) return;
  running = null;
  done++;
  world.event(() => action.settle(atOnce('done', null)));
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

const isPending = () => root.container.children.find(({type}) => type === 'q')!.value as boolean;
export const showsPending = () => running === null || isPending();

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
  return world.idle && page === wanted && type !== 'u' && running === null && !isPending();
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
