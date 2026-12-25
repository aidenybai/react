// @mutant react-reconciler/src/ReactFiberCommitEffects.js :: instance.__reactInternalSnapshotBeforeUpdate = snapshot; => instance.__reactInternalSnapshotBeforeUpdate = null;
// @mutant react-reconciler/src/ReactFiberCommitEffects.js :: instance.state = current.memoizedState; => void 0;
import {
  atPriority,
  createRoot,
  flushSync,
  React,
  SYNC,
  world,
  type HostNode,
} from '../../src/tree.ts';
import {check} from '../../src/World.ts';

/**
 * The order of the methods of a class component, and what each gets, while
 * updates of its props and state of two priorities interrupt each other and an
 * Activity hides and shows it.
 */
const {createElement} = React;
const limit = 3;
world.yields = 1;
const increment = (count: number) => count + 1;

interface Values {
  readonly prop: number;
  readonly count: number;
}

let updates = 0;
let hasTransition = false;
let isConnected = false;
/** What the last `componentDidMount` or `componentDidUpdate` saw. */
let reported: Values = {prop: 0, count: 0};
let instances = 0;
/** Callbacks of `setState` that did not run yet, and the state that each waits for. */
let callbacks: ReadonlyArray<number> = [];
let instance: any = null;
let dispatch: Record<'prop' | 'mode', () => void> = {} as any;

const root = createRoot();
const readPage = (): Values | null => {
  const node: HostNode | undefined = root.container.children.find(({type}) => type === 'node');
  return node === undefined ? null : node.value;
};
const isEqual = (left: Values | null, right: Values) =>
  left !== null && left.prop === right.prop && left.count === right.count;
const read = (component: any): Values => ({
  prop: component.props.prop,
  count: component.state.count,
});

class Component extends React.Component {
  declare props: {prop: number; ignored: number};
  state = {count: 0};
  constructor(props: any) {
    super(props);
    instances++;
    instance = this;
  }
  shouldComponentUpdate(props: any, state: any) {
    return !isEqual(read(this), {prop: props.prop, count: state.count});
  }
  render() {
    return createElement('node', {value: read(this)});
  }
  getSnapshotBeforeUpdate(props: any, state: any) {
    const previous = {prop: props.prop, count: state.count};
    check(isEqual(readPage(), previous), 'The page changed before getSnapshotBeforeUpdate');
    check(isEqual(previous, reported), 'getSnapshotBeforeUpdate got what was not on the page');
    return previous;
  }
  componentDidMount() {
    check(!isConnected, 'componentDidMount ran twice');
    isConnected = true;
    reported = readPage()!;
    // When an Activity shows its content while a transition is half rendered, the
    // instance can have what the transition wants, and not what is on the page:
    // repros/bugs/tree-did-mount-uncommitted-state.ts.
    if (!hasTransition)
      check(isEqual(reported, read(this)), 'componentDidMount is not of the page');
  }
  componentDidUpdate(props: any, state: any, snapshot: Values) {
    const previous = {prop: props.prop, count: state.count};
    check(isConnected, 'componentDidUpdate ran without componentDidMount');
    check(isEqual(previous, reported), 'componentDidUpdate got what was not on the page');
    check(isEqual(snapshot, previous), 'The snapshot is of another update');
    reported = read(this);
    check(isEqual(readPage(), reported), 'componentDidUpdate ran before the page changed');
  }
  componentWillUnmount() {
    check(isConnected, 'componentWillUnmount ran without componentDidMount');
    check(isEqual(reported, read(this)), 'componentWillUnmount got what was not on the page');
    isConnected = false;
  }
}

const App = () => {
  const [prop, updateProp] = React.useReducer(increment, 0);
  const [mode, updateMode] = React.useReducer(increment, 0);
  dispatch = {prop: updateProp, mode: updateMode};
  return createElement(
    React.Activity,
    {mode: mode % 2 === 1 ? 'hidden' : 'visible'},
    createElement(Component as any, {prop, ignored: mode}),
  );
};
flushSync(() => root.render(createElement(App, null)));
world.settle();

export const update = (what: 'prop' | 'mode' | 'state', isUrgent: boolean) => {
  // To bound the states, the first update is a transition and the last one is urgent.
  if (updates === limit || (updates === 0 && isUrgent) || (updates === limit - 1 && !isUrgent))
    return;
  updates++;
  const run = () => {
    if (what !== 'state') return dispatch[what]();
    const id = updates;
    callbacks = [...callbacks, id];
    instance.setState(
      ({count}: Values) => ({count: count + 1}),
      () => {
        check(callbacks.includes(id), 'A callback of setState ran twice');
        check(isConnected, 'A callback of setState ran while the component is hidden');
        callbacks = callbacks.filter(other => other !== id);
      },
    );
  };
  world.event(() => {
    if (isUrgent) atPriority(SYNC, run);
    else {
      hasTransition = true;
      React.startTransition(run);
    }
  });
};

/** @fair */
export const run = () => {
  world.runTask();
};

/** Interrupts a render once the component is rendered. */
export const runUntilPaint = () => {
  world.runTask(0, 11);
};

export const keepsTheInstance = () => instances === 1;

/** The methods hear of each change of a page that is visible. */
export const hearsOfEachChange = () => {
  const node: HostNode | undefined = root.container.children[0];
  if (node === undefined) return false;
  return node.hidden === !isConnected && (node.hidden || isEqual(reported, node.value));
};

/** @eventuallyAlways */
export const runsCallbacks = () => callbacks.length === 0 || !isConnected;
