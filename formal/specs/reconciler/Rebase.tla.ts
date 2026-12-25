// @mutant react-reconciler/src/ReactFiberHooks.js :: hook.baseQueue = newBaseQueueLast; => hook.baseQueue = null;
// @mutant react-reconciler/src/ReactFiberHooks.js :: current.baseQueue = baseQueue = pendingQueue; => baseQueue = pendingQueue;
// @mutant react-reconciler/src/ReactFiberLane.js :: root.pendingLanes = remainingLanes; => root.pendingLanes = NoLanes;
// @mutant react-reconciler/src/ReactFiberConcurrentUpdates.js :: update.next = pending.next; => update.next = update;
import {createRoot, dispatch, flushSync, React, show, world} from '../../src/reconciler.ts';

type Op = 'add' | 'double';

const limit = 2;
const apply = (state: number, op: Op) => (op === 'add' ? state + 1 : state * 2);
let updates: Array<{op: Op; lane: 'sync' | 'later'}> = [];
let send: (op: Op) => void = () => {};

const Child = ({value}: {value: number}) => React.createElement('i', {value});
const App = () => {
  const [state, setState] = React.useReducer(apply as any, 1) as [number, (op: Op) => void];
  send = setState;
  return React.createElement('p', {value: state}, React.createElement(Child, {value: state}));
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));

export const update = (op: Op, how: 'flushSync' | 'click' | 'timer' | 'transition') => {
  if (updates.length === limit) return;
  const isSync = how === 'flushSync' || how === 'click';
  updates.push({op, lane: isSync ? 'sync' : 'later'});
  dispatch(how === 'click' ? 'discrete' : 'default', () => {
    if (how === 'flushSync') flushSync(() => send(op));
    else if (how === 'transition') React.startTransition(() => send(op));
    else send(op);
  });
};

/** @fair */
export const run = () => {
  world.runTask();
};

/** Each number of reads of the clock is another place at which React yields. */
export const runUntilPaint = (reads: 5 | 7) => {
  world.runTask(0, reads);
};

const shown = () => root.container.children[0].value as number;

export const neverTears = () => show(root.container) === `<p ${shown()}><i ${shown()}></i></p>`;

export const settlesInOrder = () =>
  !world.idle || shown() === updates.reduce((state, {op}) => apply(state, op), 1);

/** @alwaysEventually */
export const finishes = () => world.idle;

/** @refines ./Rebase.tla */
export const refinesRebase = () => ({
  updates: updates.map(({op, lane}) => ({op, lane})),
  shown: shown(),
  busy: !world.idle,
});
