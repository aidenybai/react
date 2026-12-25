// @mutant react-native-renderer/src/ReactFiberConfigFabric.js :: node: cloneNodeWithNewProps(node, updatePayload), => node,
// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: const forceSync = !disableSchedulerTimeoutInWorkLoop && didTimeout; => const forceSync = false; if (!forceSync) return performWorkOnRootViaSchedulerTask.bind(null, root);
import {world} from '../../src/World.ts';
import {createModel, type How, readHow, type OutputNode} from '../../src/commit-renderers.ts';
import * as Native from '../../.source/commit-fabric/formal/host/FabricNative.js';
import * as React from '../../.source/commit-fabric/packages/react/src/ReactClient.js';
import * as Fabric from '../../.source/commit-fabric/packages/react-native-renderer/src/ReactFabric.js';
import * as Scheduler from '../../.source/commit-fabric/packages/scheduler/index.js';

/**
 * Fabric never mutates a view: a commit gives the native side a new tree, which shares the views
 * that stay the same. After each update that tree is the one that a mutation would have left.
 */
type Tree = 'p(a1)b' | 'bp(1a)' | 'p(b)';

world.requestPaint = Scheduler.unstable_requestPaint;
const native: any = Native.native;
const surface = 11;
/** What the ref of the view `a` has. */
let ref: any = null;
let problem = '';

const toOutput = (node: any): OutputNode => ({
  type: node.viewName === 'text' ? node.children[0].props.text : node.viewName,
  ...(node.props.value === undefined ? undefined : {value: node.props.value}),
  isHidden: node.props.style?.display === 'none',
  children: node.viewName === 'text' ? [] : node.children.map(toOutput),
});
const attach = (instance: any) => {
  if ((instance === null) === (ref === null)) problem = 'A ref is attached or detached twice';
  ref = instance;
};
const model = createModel(
  {
    React,
    // A digit is a text in a view, since Fabric can't hide a text on its own.
    createElement: ({type}, props, children) =>
      /\d/.test(type)
        ? React.createElement('text', {key: props.key}, type)
        : React.createElement(type, type === 'a' ? {...props, ref: attach} : props, children),
    render: element => Fabric.render(element, surface, null, true),
    read: () => (native.roots.get(surface) ?? []).map(toOutput),
    isIdle: () => world.idle,
  },
  2,
);
Fabric.flushSync(() => model.mount());
world.runMicrotasks();
world.settle();

// One task may yield early, which keeps the states few.
world.yields = 1;

export const update = (tree: Tree, how: Exclude<How, 'visible'>) => {
  model.step(() => world.event(() => model.update(tree, ...readHow(how))));
};

/** @fair */
export const run = () => {
  model.step(() => void world.runTask());
};

export const runUntilPaint = () => {
  model.step(() => void world.runTask(0, 9));
};

export const showsOneUpdate = () => model.showsOneUpdate();
export const endsWithTheLastUpdate = () => model.endsWithTheLastUpdate();

/** The native side gets no call that it doesn't allow, such as a child for a committed view. */
export const keepsCommittedViews = () => native.problems.length === 0;

/** The ref has the view exactly while it is on the screen, and leads to the committed node. */
export const attachesTheRef = () => {
  const find = (nodes: ReadonlyArray<any>): any =>
    nodes
      .filter(node => node.props.style?.display !== 'none')
      .map(node => (node.viewName === 'a' ? node : find(node.children)))
      .find(node => node !== undefined);
  const node = find(native.roots.get(surface) ?? []);
  return problem === '' && (ref === null ? node === undefined : ref.tag === node?.tag);
};

/**
 * The work ends, and what the app asked for last stays.
 * @eventuallyAlways
 */
export const finishes = () => world.idle && model.endsWithTheLastUpdate();
