// @mutant react-reconciler/src/ReactFiberTreeReflection.js :: if (popSearchBoundary() !== null) { => if (true) {
// @mutant react-reconciler/src/ReactFiberTreeReflection.js :: if (a.stateNode.current === a) { => if (true) {
import {
  createRoot,
  flushSync,
  Host,
  React,
  Reconciler,
  world,
  type HostNode,
} from '../../src/commit-stable.ts';
import * as Reflection from '../../.source/commit/packages/react-reconciler/src/ReactFiberTreeReflection.js';
import {parseTree, type TreeNode} from '../../src/commit-trees.ts';

/**
 * The questions that React asks about its own tree, for all small trees and an update from each to
 * each, also while the update renders. `a`, `b` and `p` are elements, `1` is a text, `f` a Fragment,
 * `h` a hidden `<Activity>` and `o` a portal. The answers have to be those of the host tree.
 */
type Tree =
  | ''
  | 'a'
  | 'f(a)b'
  | 'f(a)1'
  | 'af()b'
  | 'f(f(a)b)'
  | 'p(f(a)b)'
  | 'p(af(b))a'
  | 'p(h(a)b)'
  | 'h(f(a))b'
  | 'f(h(a)b)'
  | 'f(o(a)b)'
  | 'p(p(a)b)';

const tags = {text: 6, element: 5, fragment: 7, root: 3, portal: 4, offscreen: 22};

const portal: HostNode = Host.createHostContainer();
const createElements = (nodes: ReadonlyArray<TreeNode>): Array<unknown> =>
  nodes.map(({type, children}, index) => {
    if (type === '1') return type;
    const key = `${type}${index}`;
    const content = createElements(children);
    if (type === 'o') return createPortal(content, key);
    if (type === 'h') return React.createElement(React.Activity, {key, mode: 'hidden'}, ...content);
    return React.createElement(type === 'f' ? React.Fragment : type, {key}, ...content);
  });
const createPortal = (children: unknown, key: string) =>
  Reconciler.createPortal(children, portal, null, key as any);

const root = createRoot();
let stage: 'mount' | 'update' | 'done' = 'mount';
/** The fibers of the first tree. */
let before: ReadonlyArray<any> = [];

const collect = (fiber: any): Array<any> => {
  const fibers = [fiber];
  for (let child = fiber.child; child !== null; child = child.sibling) {
    fibers.push(...collect(child));
  }
  return fibers;
};
const getFibers = () => collect(root.fiberRoot.current);

export const mount = (tree: Tree) => {
  if (stage !== 'mount') return;
  stage = 'update';
  flushSync(() => root.render(createElements(parseTree(tree))));
  world.settle();
  before = getFibers();
};

export const update = (tree: Tree, reads: 7 | 12) => {
  if (stage !== 'update') return;
  stage = 'done';
  world.event(() => React.startTransition(() => root.render(createElements(parseTree(tree)))));
  world.runTask(0, reads);
};

/** @fair */
export const run = () => {
  world.runTask();
};

/** `return` can point to either of the two fibers of the parent. */
const isSame = (a: any, b: any) => a === b || (a.alternate !== null && a.alternate === b);
const isHost = (fiber: any) => fiber.tag === tags.element || fiber.tag === tags.text;
const hostsOf = (fibers: ReadonlyArray<any>) => fibers.filter(isHost);
const isInHidden = (fiber: any): boolean =>
  fiber !== null &&
  ((fiber.tag === tags.offscreen && fiber.memoizedState !== null) || isInHidden(fiber.return));
const isInPortal = (fiber: any): boolean =>
  fiber !== null && (fiber.tag === tags.portal || isInPortal(fiber.return));

/** Either of the two fibers of a node leads to the one on the screen. */
export const findsTheCurrentFiber = () =>
  getFibers().every(fiber =>
    [fiber, fiber.alternate]
      .filter(either => either !== null)
      .every(either => Reflection.findCurrentFiberUsingSlowPath(either) === fiber),
  );

/** A fiber that has left the tree is not mounted. */
export const forgetsDeletedFibers = () => {
  if (!world.idle) return true;
  const fibers = new Set(getFibers().flatMap(fiber => [fiber, fiber.alternate]));
  return before
    .filter(fiber => !fibers.has(fiber))
    .every(fiber => Reflection.getNearestMountedFiber(fiber) === null);
};

export const findsTheFirstHostFiber = () =>
  getFibers().every(fiber => {
    const hosts = hostsOf(collect(fiber));
    const isOutside = (host: any): boolean =>
      isSame(host, fiber) || (host.tag !== tags.portal && isOutside(host.return));
    return (
      Reflection.findCurrentHostFiber(fiber) === (hosts[0] ?? null) &&
      Reflection.findCurrentHostFiberWithNoPortals(fiber) === (hosts.find(isOutside) ?? null)
    );
  });

const getAncestors = (fiber: any): Array<any> =>
  fiber === null ? [] : [fiber, ...getAncestors(fiber.return)];

export const knowsWhatContains = () => {
  const fibers = getFibers();
  return fibers.every(parent =>
    fibers.every(
      child =>
        Reflection.doesFiberContain(parent, child) ===
        getAncestors(child).some(node => isSame(node, parent)),
    ),
  );
};

/** Whether `first` comes before `second` in the document. */
const isBefore = (first: HostNode, second: HostNode): boolean => {
  const getPath = (node: HostNode): Array<number> =>
    node.parent === null ? [] : [...getPath(node.parent), node.parent.children.indexOf(node)];
  const [a, b] = [getPath(first), getPath(second)];
  const index = a.findIndex((step, depth) => step !== b[depth]);
  // A node comes before what is in it.
  return index === -1 ? a.length < b.length : a[index] < b[index];
};

/** The caller has to pass current fibers: repros/bugs/commit-fragment-position-flips.ts. */
export const knowsTheOrder = () => {
  const hosts = hostsOf(getFibers()).filter(fiber => !isInHidden(fiber) && !isInPortal(fiber));
  return hosts.every(fiber =>
    hosts.every(
      other =>
        Reflection.isFiberPreceding(fiber, other) === isBefore(other.stateNode, fiber.stateNode) &&
        Reflection.isFiberFollowing(fiber, other) === isBefore(fiber.stateNode, other.stateNode),
    ),
  );
};

/** The children of a Fragment and the nodes next to it are neighbors in the host tree. */
export const knowsTheNeighbors = () =>
  getFibers()
    .filter(fiber => fiber.tag === tags.fragment && !isInHidden(fiber) && !isInPortal(fiber))
    .every(fragment => {
      const parent = Reflection.getFragmentParentInstanceOrContainerFiber(fragment);
      const children: Array<HostNode> = [];
      Reflection.traverseFragmentInstancesAndTextInstances(fragment, (child: any) => {
        if (!isInPortal(child)) children.push(child.stateNode);
        return false;
      });
      const [previous, next] = Reflection.getFragmentInstanceOrTextInstanceSiblings(fragment);
      const nodes = Reflection.getInstanceFromHostFiber(parent).children.filter(
        (node: HostNode) => !node.hidden,
      );
      const around = [previous, next].map((fiber: any) =>
        fiber === null ? null : fiber.stateNode,
      );
      const start = around[0] === null ? 0 : nodes.indexOf(around[0]) + 1;
      const end = around[1] === null ? nodes.length : nodes.indexOf(around[1]);
      const between = nodes.slice(start, end);
      return (
        end >= start &&
        between.length === children.length &&
        between.every((node: HostNode, index: number) => node === children[index])
      );
    });
