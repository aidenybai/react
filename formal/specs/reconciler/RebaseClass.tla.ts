// @mutant react-reconciler/src/ReactFiberClassUpdateQueue.js :: queue.firstBaseUpdate = newFirstBaseUpdate; => queue.firstBaseUpdate = null;
// @mutant react-reconciler/src/ReactFiberClassUpdateQueue.js :: currentQueue.lastBaseUpdate = lastPendingUpdate; => currentQueue.lastBaseUpdate = currentLastBaseUpdate;
// @mutant react-reconciler/src/ReactFiberClassUpdateQueue.js :: callbacks.push(callback); => callbacks[0] = callback;
import {
  Component,
  createRoot,
  dispatch,
  flushSync,
  React,
  show,
  world,
} from '../../src/reconciler.ts';

type Op = 'add' | 'double';

const limit = 2;
const apply = (state: number, op: Op) => (op === 'add' ? state + 1 : state * 2);
let updates: Array<{op: Op; lane: 'sync' | 'later'}> = [];
/** How often React called the callback of each update. */
let called: Array<number> = [];
let send: (op: Op, index: number) => void = () => {};

const Child = ({value}: {value: number}) => React.createElement('i', {value});
class App extends Component<{}, {count: number}> {
  state = {count: 1};
  componentDidMount() {
    send = (op, index) =>
      this.setState(
        ({count}) => ({count: apply(count, op)}),
        () => {
          called[index]++;
        },
      );
  }
  render() {
    const {count} = this.state;
    return React.createElement('p', {value: count}, React.createElement(Child, {value: count}));
  }
}
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));

export const update = (op: Op, how: 'flushSync' | 'click' | 'timer' | 'transition') => {
  if (updates.length === limit) return;
  const isSync = how === 'flushSync' || how === 'click';
  const index = updates.length;
  updates.push({op, lane: isSync ? 'sync' : 'later'});
  called.push(0);
  dispatch(how === 'click' ? 'discrete' : 'default', () => {
    if (how === 'flushSync') flushSync(() => send(op, index));
    else if (how === 'transition') React.startTransition(() => send(op, index));
    else send(op, index);
  });
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 5 | 7) => {
  world.runTask(0, reads);
};

const shown = () => root.container.children[0].value as number;

export const neverTears = () => show(root.container) === `<p ${shown()}><i ${shown()}></i></p>`;

/** "`callback`: React will call it after your update is committed", once. */
export const callsBackOnce = () =>
  updates.every(({lane}, index) =>
    lane === 'sync' || world.idle ? called[index] === 1 : called[index] <= 1,
  );

/** @alwaysEventually */
export const finishes = () => world.idle;

/** @refines ./Rebase.tla */
export const refinesRebase = () => ({
  updates: updates.map(({op, lane}) => ({op, lane})),
  shown: shown(),
  busy: !world.idle,
});
