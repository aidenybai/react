// @mutant react-reconciler/src/ReactFiberAsyncAction.js :: rejectedThenable.status = 'rejected'; => rejectedThenable.status = 'fulfilled';
// @mutant react-reconciler/src/ReactFiberHooks.js :: reason: error, => reason: null,
// @mutant react/src/ReactStartTransition.js :: returnValue.then(noop, reportGlobalError); => returnValue.then(noop, noop);
/**
 * Every error of an action reaches a boundary or `reportError`, exactly once.
 * useTransition: "Once the function passed to `startTransition` errors, the
 * fallback for the error boundary will be displayed." useActionState: "React
 * cancels all queued actions and shows the nearest Error Boundary." form:
 * "React displays the boundary's fallback when the function throws."
 */
import {
  Component,
  createRoot,
  dispatch,
  flushSync,
  host,
  React,
  Reconciler,
  world,
} from '../../src/reconciler.ts';

type Api = 'plain' | 'hook' | 'state' | 'form';
type Counts = Record<Api, number>;

const apis: Array<Api> = ['plain', 'hook', 'state', 'form'];
const limit = 2;
/** The APIs of the actions so far. The second comes no earlier in `Api`, to have fewer states. */
const started: Array<Api> = [];
let toggles = 0;
let isHidden = false;
let failures: Counts = {plain: 0, hook: 0, state: 0, form: 0};
/** The actions that run. `useActionState` holds the next one back. */
const settlers: Record<Api, Array<{resolve: () => void; reject: (error: Error) => void}>> = {
  plain: [],
  hook: [],
  state: [],
  form: [],
};

const act = (api: Api, isLate: boolean): unknown => {
  if (!isLate) {
    failures = {...failures, [api]: failures[api] + 1};
    throw new Error(api);
  }
  return new Promise<void>((resolve, reject) => {
    settlers[api].push({resolve, reject});
  });
};
const runState = (_state: unknown, isLate: boolean) => act('state', isLate);
const send: Record<Api, (isLate: boolean) => void> = {
  plain: isLate => React.startTransition(() => act('plain', isLate)),
  hook: () => {},
  state: () => {},
  form: isLate =>
    Reconciler.startHostTransition(host.browser.formFiber, {}, () => act('form', isLate), null),
};
const Hook = () => {
  const [, start] = React.useTransition();
  send.hook = isLate => start(() => act('hook', isLate));
  return React.createElement('p', {value: 'hook'});
};
const State = () => {
  const [, dispatchAction] = React.useActionState(runState, null);
  send.state = isLate => React.startTransition(() => dispatchAction(isLate));
  return React.createElement('p', {value: 'state'});
};
class Boundary extends Component<{children?: any}, {hasError: boolean}> {
  state = {hasError: false};
  static getDerivedStateFromError() {
    return {hasError: true};
  }
  render() {
    return this.state.hasError ? React.createElement('p', {value: 'error'}) : this.props.children;
  }
}
let setMode: (mode: 'visible' | 'hidden') => void = () => {};
const App = () => {
  const [mode, set] = React.useState('visible');
  setMode = set;
  return React.createElement(
    React.Activity,
    {mode},
    React.createElement(Boundary, null, React.createElement(Hook, null)),
    React.createElement(Boundary, null, React.createElement(State, null)),
    React.createElement(Boundary, null, React.createElement('form', {value: 'form'})),
  );
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));

/** The boundaries that show their fallback, in the order of `App`. */
const isBroken = (api: Exclude<Api, 'plain'>) =>
  root.container.children[['hook', 'state', 'form'].indexOf(api)].value === 'error';

/**
 * An action that waits for its answer, or one that throws at once. `useTransition` and forms start
 * no action while the error of another isn't shown, as its end would hide the error:
 * repros/bugs/reconciler-later-action-hides-error.ts.
 */
export const start = (api: Api, isLate: boolean) => {
  // One action without a component is enough, and one that throws at once needs no React.
  if (api === 'plain' && (!isLate || started.length > 0)) return;
  if (started.length === limit || (api !== 'plain' && isBroken(api))) return;
  if (toggles > 0 && started.length > 0) return;
  if (started.some(other => apis.indexOf(api) < apis.indexOf(other))) return;
  if ((api === 'hook' || api === 'form') && settlers[api].length + failures[api] > 0) return;
  started.push(api);
  dispatch('discrete', () => send[api](isLate));
};

/** @fair */
export const settle = (api: Api, isError: boolean) => {
  const settler = settlers[api].shift();
  if (settler === undefined) return;
  if (isError) failures = {...failures, [api]: failures[api] + 1};
  world.event(() => (isError ? settler.reject(new Error(api)) : settler.resolve()));
};

/** Hides the components, or shows them, around a single action. Two actions overlap on the screen. */
export const toggle = () => {
  if (toggles === limit || started.length > 1) return;
  toggles++;
  isHidden = !isHidden;
  dispatch('discrete', () => setMode(isHidden ? 'hidden' : 'visible'));
};

/** @fair */
export const run = () => {
  world.runTask();
};

const reported = (): Counts => {
  const count = (errors: Array<unknown>, api: Api) =>
    errors.filter(error => (error as Error | null)?.message === api).length;
  const caught = root.errors.map(({error}) => error);
  return {
    plain: count(world.errors, 'plain'),
    hook: count(caught, 'hook'),
    state: count(caught, 'state'),
    form: count(caught, 'form'),
  };
};

const components = ['hook', 'state', 'form'] as const;
const areAllSettled = () => Object.values(settlers).every(({length}) => length === 0);

/** A boundary that catches an error while an `Activity` hides it reports it when it shows. */
export const boundariesReportWhatTheyShow = () =>
  isHidden || components.every(api => isBroken(api) === reported()[api] > 0);

/**
 * No error is left once the components show and React has nothing to do. Errors wait for all actions
 * that run, like their updates: "React currently batches them together."
 */
export const losesNoError = () =>
  !world.idle ||
  isHidden ||
  !areAllSettled() ||
  components.every(api => failures[api] === 0 || isBroken(api));

/** @alwaysEventually */
export const finishes = () => world.idle && areAllSettled();

/** @refines ./ActionErrors.tla */
export const refinesActionErrors = () => ({
  pending: {
    plain: settlers.plain.length,
    hook: settlers.hook.length,
    state: settlers.state.length,
    form: settlers.form.length,
  },
  failures,
  reported: reported(),
  hidden: isHidden,
});
