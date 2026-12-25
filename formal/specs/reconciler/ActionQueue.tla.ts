// @mutant react-reconciler/src/ReactFiberHooks.js :: actionQueue.state = nextState; => (nextState);
// @mutant react-reconciler/src/ReactFiberHooks.js :: actionQueue.action = null; => actionQueue.pending = null;
// @mutant react-reconciler/src/ReactFiberHooks.js :: setPendingState(true); => setPendingState(false);
import {
  Component,
  createRoot,
  dispatch,
  flushSync,
  React,
  show,
  world,
} from '../../src/reconciler.ts';

const limit = 3;
let count = 0;
let running = 0;
let started = 0;
let hasFailed = false;
let result: Array<number> = [];
let settle: {resolve: (state: Array<number>) => void; reject: (error: Error) => void} | null = null;
let send: (payload: number) => void = () => {};
/** What an action got as the previous state, when it isn't what the one before returned. */
let wrongState: string | null = null;

const action = (state: Array<number>, payload: number) => {
  if (state.join() !== result.join() || running !== 0) wrongState = `${payload} got ${state}`;
  running = payload;
  started++;
  return new Promise<Array<number>>((resolve, reject) => {
    settle = {resolve, reject};
  });
};
const Counter = () => {
  const [state, dispatchAction, isPending] = React.useActionState(action, []);
  send = dispatchAction;
  return React.createElement('p', {value: `${state.join()}${isPending ? '...' : ''}`});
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
const root = createRoot();
flushSync(() =>
  root.render(React.createElement(Boundary, null, React.createElement(Counter, null))),
);

export const press = () => {
  if (count === limit) return;
  const payload = ++count;
  dispatch('discrete', () => React.startTransition(() => send(payload)));
};

/** @fair */
export const respond = () => {
  if (running === 0) return;
  result = [...result, running];
  running = 0;
  world.event(() => settle!.resolve(result));
};

export const refuse = () => {
  if (running === 0) return;
  running = 0;
  hasFailed = true;
  world.event(() => settle!.reject(new Error('refused')));
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 7) => {
  world.runTask(0, reads);
};

const shown = () => root.container.children[0].value as string;

export const passesTheLastResult = () => wrongState === null;

/** "`isPending`: tells you whether there is a pending Transition". It shows from the event on. */
export const showsPending = () => running === 0 || shown().endsWith('...');

/** A screen without a pending action has the results of all actions so far. */
export const showsAllResults = () =>
  shown().endsWith('...') || shown() === 'error' || hasFailed || shown() === result.join();

/** "React cancels all queued actions and shows the nearest Error Boundary." */
export const showsTheError = () =>
  !hasFailed || !world.idle || show(root.container) === '<p error></p>';

/** @alwaysEventually */
export const finishes = () => world.idle && running === 0;

/** @refines ./ActionQueue.tla */
export const refinesActionQueue = () => ({
  waiting: hasFailed
    ? []
    : Array.from({length: count - started}, (_, index) => started + index + 1),
  running,
  result,
  failed: hasFailed,
  count,
});
