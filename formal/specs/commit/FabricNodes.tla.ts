// @mutant react-native-renderer/src/ReactFiberConfigFabric.js :: clone = cloneNodeWithNewChildren(node); => clone = node;
// @mutant react-native-renderer/src/ReactFiberConfigFabric.js :: clone = cloneNodeWithNewProps(node, updatePayload); => clone = Object.assign(node, {props: {...node.props, ...updatePayload}});
// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: performWorkOnRootViaSchedulerTask.bind(null, root), => () => null,
import {world} from '../../src/World.ts';
import {parseTree, type TreeNode} from '../../src/commit-trees.ts';
import * as Native from '../../.source/commit-fabric/formal/host/FabricNative.js';
import * as React from '../../.source/commit-fabric/packages/react/src/ReactClient.js';
import * as Fabric from '../../.source/commit-fabric/packages/react-native-renderer/src/ReactFabric.js';

/**
 * The calls of Fabric to the native side, which `observe` takes one at a time. `H` is an `<Activity>`
 * that hides its content, and `V` the same one when it shows it.
 */
type Tree = 'p(aV(b))' | 'p(aH(b))' | 'p(V(b)a)' | 'p(V(b(c)))' | 'aV(b)p';
interface NativeNode {
  readonly tag: number;
  readonly look: number;
  readonly kids: ReadonlySet<number>;
}

const limit = 2;
const surface = 11;
const native: any = Native.native;
let updates = 0;
let tree: Tree = 'p(aV(b))';

const toElements = (nodes: ReadonlyArray<TreeNode>): Array<unknown> =>
  nodes.map(({type, children}) => {
    const inner = children.length === 0 ? undefined : toElements(children);
    return type === 'V' || type === 'H'
      ? React.createElement(
          React.Activity,
          {key: 'activity', mode: type === 'H' ? 'hidden' : 'visible'},
          inner,
        )
      : React.createElement(type, {key: type, value: type === 'a' ? updates : 0}, inner);
  });
const render = () => Fabric.render(toElements(parseTree(tree)) as any, surface, null, true);
const calls: Array<any> = [];
native.calls = calls;
Fabric.flushSync(() => void render());
world.runMicrotasks();
world.settle();

let nodes: ReadonlyArray<NativeNode> = [];
let sealed: ReadonlySet<number> = new Set();
let root: ReadonlySet<number> = new Set();
let screen: ReadonlySet<number> = new Set();

export const update = (next: Tree) => {
  if (updates === limit || calls.length > 0 || !world.idle) return;
  updates++;
  tree = next;
  world.event(() => React.startTransition(() => void render()));
};

/** @fair */
export const run = () => {
  if (calls.length === 0) world.runTask();
};

/** What a node looks like, as a number. */
const getLook = (props: any): number =>
  (props.value ?? 0) * 2 + (props.style?.display === 'none' ? 1 : 0);
const collect = (kids: Iterable<number>): Array<number> =>
  [...kids].flatMap(id => [id, ...collect(nodes[id - 1].kids)]);

/** @fair */
export const observe = () => {
  const call = calls.shift();
  if (call === undefined) return;
  if (call.type === 'make') {
    nodes = [
      ...nodes,
      {tag: call.tag / 2, look: getLook(call.props), kids: new Set<number>(call.children)},
    ];
  } else if (call.type === 'append') {
    nodes = nodes.map((node, index) =>
      index + 1 === call.parent ? {...node, kids: new Set([...node.kids, call.child])} : node,
    );
  } else {
    root = new Set(call.children);
    screen = new Set(collect(root));
    sealed = new Set([...sealed, ...screen]);
  }
};

const getRoot = (): ReadonlyArray<any> => native.roots.get(surface);
/** The native tree is still what React has made with its calls. */
export const keepsItsNodes = () => {
  if (calls.length > 0) return true;
  const isKept = (node: any): boolean => {
    const {tag, look, kids} = nodes[node.id - 1];
    return (
      node.tag === tag * 2 &&
      getLook(node.props) === look &&
      node.children.length === kids.size &&
      node.children.every((child: any) => kids.has(child.id) && isKept(child))
    );
  };
  return getRoot().every(isKept);
};

/** The visible views, in the notation of the trees without `V` and `H`. */
const print = (views: ReadonlyArray<any>): string =>
  views
    .filter(view => getLook(view.props) % 2 === 0)
    .map(view => view.viewName + (view.children.length === 0 ? '' : `(${print(view.children)})`))
    .join('');
const printTree = (list: ReadonlyArray<TreeNode>): string =>
  list
    .map(({type, children}) => {
      if (type === 'H') return '';
      const inner = printTree(children);
      return type === 'V' ? inner : type + (inner === '' ? '' : `(${inner})`);
    })
    .join('');

/** A native call that isn't allowed is a problem of its own, see `host/FabricNative.js`. */
export const callsAreAllowed = () => native.problems.length === 0;

/**
 * The work ends, and what the app asked for last stays.
 * @eventuallyAlways
 */
export const finishes = () =>
  world.idle && calls.length === 0 && print(getRoot()) === printTree(parseTree(tree));

/** @refines ./FabricNodes.tla */
export const refinesFabricNodes = () => ({count: nodes.length, nodes, sealed, root, screen});
