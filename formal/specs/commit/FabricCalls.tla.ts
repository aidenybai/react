// @mutant react-native-renderer/src/ReactGenericBatching.js :: return batchedUpdatesImpl(fn, bookkeeping); => return void 0;
// @mutant react-native-renderer/src/ReactNativePublicCompat.js :: fabricUIManager.dispatchCommand(node, command, args); => void 0;
// @mutant react-native-renderer/src/ReactFabricComponentTree.js :: return instance.canonical.internalInstanceHandle; => return null;
import {world} from '../../src/World.ts';
import * as Native from '../../.source/commit-fabric/formal/host/FabricNative.js';
import * as React from '../../.source/commit-fabric/packages/react/src/ReactClient.js';
import * as Batching from '../../.source/commit-fabric/packages/react-native-renderer/src/ReactGenericBatching.js';
import * as Tree from '../../.source/commit-fabric/packages/react-native-renderer/src/ReactFabricComponentTree.js';
import * as Fabric from '../../.source/commit-fabric/packages/react-native-renderer/src/ReactFabric.js';

/**
 * What an app calls at one point of its life: updates in an event of the native side, `flushSync`,
 * commands for a view, the functions for a class component or a text, and components that throw.
 * Each run makes one of them, from the first render to the end of its work.
 */
const h = React.createElement;
const native: any = Native.native;
const surface = 11;
let isUsed = false;
let problem = '';
const expect = (what: string, got: unknown, wanted: unknown) => {
  if (JSON.stringify(got) !== JSON.stringify(wanted) && problem === '') {
    problem = `${what} is ${JSON.stringify(got)}, not ${JSON.stringify(wanted)}`;
  }
};
const start = () => {
  if (isUsed) return false;
  isUsed = true;
  return true;
};
const errors: Array<string> = [];
const mount = (element: unknown) => {
  const report = (kind: string) => (error: any) => void errors.push(`${kind} ${error.message}`);
  const options = {onCaughtError: report('caught'), onUncaughtError: report('uncaught')};
  world.event(() => void Fabric.render(element as any, surface, null, true, options as any));
  world.settle();
};
const getViews = (): ReadonlyArray<any> => native.roots.get(surface) ?? [];
const getValue = () => getViews()[0].props.value;

/** Updates of one event are rendered together after it, in whichever batches they are. */
export const updateInAnEvent = (updates: 1 | 2 | 3, nesting: 'none' | 'outer' | 'inner') => {
  if (!start()) return;
  let renders = 0;
  let view: any = null;
  let set: (update: (count: number) => number) => void = () => {};
  const App = () => {
    const [count, setCount] = React.useState(0);
    set = setCount;
    renders++;
    return h('a', {
      value: count,
      ref: (instance: any) => {
        view = instance;
      },
    });
  };
  mount(h(App));
  native.onDispatch = () => {
    for (let index = 0; index < updates; index++) {
      const update = () => set(count => count + 1);
      if (nesting === 'inner') Batching.batchedUpdates(update, null);
      else update();
      expect('The screen in an event', getValue(), 0);
    }
  };
  const send = () => native.onEvent(view.handle, 'topClick', {});
  world.event(() => (nesting === 'outer' ? Batching.batchedUpdates(send, null) : send()));
  world.settle();
  expect('The screen after an event', getValue(), updates);
  expect('The renders', renders, 2);
};

/** React can't render while it renders or commits, so the update waits until that is over. */
export const flushSyncIn = (place: 'event' | 'layout effect' | 'passive effect') => {
  if (!start()) return;
  let set: (count: number) => void = () => {};
  const flush = () => {
    Fabric.flushSync(() => set(1));
    expect(`The screen in the ${place}`, getValue(), place === 'event' ? 1 : 0);
  };
  const App = () => {
    const [count, setCount] = React.useState(0);
    set = setCount;
    React.useLayoutEffect(() => {
      if (place === 'layout effect') flush();
    }, []);
    React.useEffect(() => {
      if (place === 'passive effect') flush();
    }, []);
    return h('a', {value: count});
  };
  mount(h(App));
  if (place === 'event') world.event(flush);
  world.settle();
  expect('The screen at the end', getValue(), 1);
};

/** A command goes to the node of the last commit, and nowhere once the view has gone. */
export const sendCommand = (
  type: 'command' | 'accessibility',
  moment: 'mount' | 'update' | 'gone',
) => {
  if (!start()) return;
  let view: any = null;
  const attach = (instance: any) => {
    if (instance !== null) view = instance;
  };
  mount(h('p', null, h('a', {value: 0, ref: attach})));
  if (moment === 'update') mount(h('p', null, h('a', {value: 1, ref: attach})));
  const [node] = getViews()[0].children;
  if (moment === 'gone') mount(h('p'));
  if (type === 'command') Fabric.dispatchCommand(view, 'focus', [1]);
  else Fabric.sendAccessibilityEvent(view, 'click');
  const {commands} = native;
  expect('The number of commands', commands.length, moment === 'gone' ? 0 : 1);
  if (commands.length === 0) return;
  expect('The command', commands[0].slice(1), type === 'command' ? ['focus', [1]] : ['click']);
  if (commands[0][0] !== node) problem = 'The command goes to an old node';
};

/** A class component stands for its first view, and a text has a handle but no tag. */
export const find = (content: 'view' | 'views' | 'component' | 'nothing' | 'text') => {
  if (!start()) return;
  let component: any = null;
  class App extends React.Component {
    render() {
      component = this;
      if (content === 'nothing') return null;
      if (content === 'text') return h('RCTText', {key: 'text'}, 'text');
      const view = h('a', {key: 'a', value: 1});
      if (content === 'component') return h(() => view);
      return content === 'view' ? view : [view, h('b', {key: 'b'})];
    }
  }
  mount(h(App));
  const first = getViews()[0] ?? null;
  expect('findNodeHandle', Fabric.findNodeHandle(component), first === null ? null : first.tag);
  const host: any = Fabric.findHostInstance_DEPRECATED(component);
  expect('findHostInstance', host === null ? null : host.tag, first === null ? null : first.tag);
  if (host === null) return;
  if (
    Tree.getClosestInstanceFromNode({canonical: {internalInstanceHandle: host.handle}} as any) !==
    host.handle
  ) {
    problem = 'The instance of a node is another one';
  }
  if (content !== 'text') return;
  const text: any = Fabric.getPublicInstanceFromInternalInstanceHandle(host.handle.child);
  const node: any = Fabric.getNodeFromInternalInstanceHandle(host.handle.child);
  expect('The node of a text', node.props.text, 'text');
  if (text.handle !== host.handle.child) problem = 'A text has another handle';
};

/** An error reaches the nearest boundary, and the native side has the tree with its fallback. */
export const fail = (
  place: 'render' | 'layout' | 'passive',
  hasBoundary: boolean,
  moment: 'mount' | 'update',
) => {
  if (!start()) return;
  const Failing = ({fails}: {fails: boolean}) => {
    if (fails && place === 'render') throw new Error('failure');
    React.useLayoutEffect(() => {
      if (fails && place === 'layout') throw new Error('failure');
    });
    React.useEffect(() => {
      if (fails && place === 'passive') throw new Error('failure');
    });
    return h('a', {value: 1});
  };
  class Boundary extends React.Component {
    static getDerivedStateFromError = () => ({hasFailed: true});
    state = {hasFailed: false};
    render() {
      return this.state.hasFailed ? h('f') : (this as any).props.children;
    }
  }
  const create = (fails: boolean) =>
    h('p', null, h(hasBoundary ? Boundary : React.Fragment, null, h(Failing, {fails})), h('b'));
  if (moment === 'update') {
    mount(create(false));
    expect('The errors before the update', errors, []);
  }
  mount(create(true));
  expect('The errors', errors, [hasBoundary ? 'caught failure' : 'uncaught failure']);
  const print = ({viewName, children}: any): string =>
    viewName + (children.length === 0 ? '' : `(${children.map(print).join('')})`);
  expect('The screen', getViews().map(print).join(''), hasBoundary ? 'p(fb)' : '');
};

export const keepsItsPromises = () => problem === '' && native.problems.length === 0;
