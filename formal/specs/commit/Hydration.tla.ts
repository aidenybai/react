// @mutant react-reconciler/src/ReactFiberHydrationContext.js :: nextHydratableInstance = skipPastDehydratedSuspenseInstance(fiber); => nextHydratableInstance = null;
// @mutant react-reconciler/src/ReactFiberHydrationContext.js :: getFirstHydratableChildWithinSuspenseInstance(suspenseInstance); => null;
import {
  createRoot,
  hydrateRoot,
  Host,
  React,
  show,
  world,
  type HostNode,
  type Root,
} from '../../src/commit-stable.ts';
import {parseTree, type TreeNode} from '../../src/commit-trees.ts';

/**
 * Hydrates every small client tree over every small server tree. In the names of the trees, `a` and
 * `b` are elements, `1` and `2` are texts, and `p`, `s`, `c` and `h` are an element, a `<Suspense>`,
 * a visible `<Activity>` and a hidden one around the nodes in the parentheses.
 */
type Tree =
  | ''
  | 'a'
  | 'b'
  | '1'
  | '2'
  | 'ab'
  | 'ba'
  | 'a1'
  | '1a'
  | 'p()'
  | 'p(a)'
  | 'p(1)'
  | 'p(1)a'
  | 's()'
  | 's(a)'
  | 's(1)'
  | 's(2)'
  | 's(a)1'
  | 's(a)2'
  | 's(b)1'
  | 'p(s(1)a)'
  | 'p(s(2)b)'
  | 's(s(1)a)'
  | 's(s(2)a)'
  | 's(s(1)b)'
  | 'c(a)'
  | 'c(1)'
  | 'c(2)a'
  | 'c(s(1))'
  | 's(c(1)a)'
  | 's(c(2)a)'
  | 'h(a)'
  | 'h(a)1'
  | 'p(h(s(1))a)';

const isText = (node: TreeNode) => node.type === '1' || node.type === '2';
const isBoundary = (node: TreeNode) => node.type === 's' || node.type === 'c';

/** How many refs of an `a` are attached. */
let attached = 0;
const ref = () => {
  attached++;
  return () => {
    attached--;
  };
};

const createElements = (nodes: ReadonlyArray<TreeNode>): Array<unknown> =>
  nodes.map((node, key) => {
    if (isText(node)) return node.type;
    const children = createElements(node.children);
    if (node.type === 's') return React.createElement(React.Suspense, {key}, ...children);
    if (node.type === 'c' || node.type === 'h') {
      const mode = node.type === 'h' ? 'hidden' : 'visible';
      return React.createElement(React.Activity, {key, mode}, ...children);
    }
    return React.createElement(node.type, {key, ref: node.type === 'a' ? ref : null}, ...children);
  });

/** The server renders nothing for a hidden Activity. */
const createServerNodes = (nodes: ReadonlyArray<TreeNode>): Array<HostNode> =>
  nodes.flatMap(node => {
    if (node.type === 'h') return [];
    if (isText(node)) return [Host.createServerNode('text', {text: node.type}, [])];
    // React writes the only text of an element with the element.
    if (node.children.length === 1 && isText(node.children[0])) {
      const fields = {type: node.type, text: node.children[0].type};
      if (!isBoundary(node)) return [Host.createServerNode('element', fields, [])];
    }
    const children = createServerNodes(node.children);
    if (node.type === 's') return [Host.createServerNode('suspense', {state: 'done'}, children)];
    if (node.type === 'c') return [Host.createServerNode('activity', {}, children)];
    return [Host.createServerNode('element', {type: node.type}, children)];
  });

interface Outcome {
  /** How many boundaries React renders on the client, with the root as one. */
  failures: number;
  /** How many elements and texts of the server stay. */
  kept: number;
  /** Whether an Activity has no server node, see `compare`. */
  isStuck: boolean;
  /** The nodes at the end of the container that React leaves there, as other scripts add some. */
  extra: ReadonlyArray<TreeNode>;
}

/** What has to happen when `client` hydrates `server`, which are the contents of one boundary. */
const compare = (
  server: ReadonlyArray<TreeNode>,
  client: ReadonlyArray<TreeNode>,
  isRoot = false,
): Outcome => {
  let kept = 0;
  let isStuck = false;
  const boundaries: Array<[TreeNode, TreeNode]> = [];
  let extra: ReadonlyArray<TreeNode> = [];
  const matches = (
    serverList: ReadonlyArray<TreeNode>,
    clientList: ReadonlyArray<TreeNode>,
    isContainer = false,
  ): boolean => {
    const left = serverList.filter(node => node.type !== 'h');
    for (const node of clientList) {
      if (node.type === 'h') continue;
      const serverNode = left.shift();
      if (serverNode === undefined || serverNode.type !== node.type) {
        // React doesn't get past such an Activity: repros/bugs/commit-activity-hydration-mismatch.ts.
        isStuck = node.type === 'c';
        return false;
      }
      if (isBoundary(node)) {
        boundaries.push([serverNode, node]);
        continue;
      }
      kept++;
      const only = [serverNode.children, node.children].map(getOnlyText);
      if (only[0] !== only[1]) return false;
      if (only[0] === null && !matches(serverNode.children, node.children)) return false;
    }
    if (isContainer) extra = left;
    return isContainer || left.length === 0;
  };
  if (!matches(server, client, isRoot)) return {failures: 1, kept: 0, isStuck, extra: []};
  const outcome = {failures: 0, kept, isStuck: false, extra};
  // A boundary hydrates after what is around it.
  for (const [serverNode, node] of boundaries) {
    const inner = compare(serverNode.children, node.children);
    outcome.failures += inner.failures;
    outcome.kept += inner.kept;
    outcome.isStuck ||= inner.isStuck;
  }
  return outcome;
};

const getOnlyText = (nodes: ReadonlyArray<TreeNode>) =>
  nodes.length === 1 && isText(nodes[0]) ? nodes[0].type : null;

const collect = (node: HostNode): Array<HostNode> => [node, ...node.children.flatMap(collect)];

let root: Root | null = null;
let expected: Outcome = {failures: 0, kept: 0, isStuck: false, extra: []};
let clientOnly = '';
let extra: ReadonlyArray<HostNode> = [];
let kept = 0;
let attachedInClientOnly = 0;

export const hydrate = (server: Tree, client: Tree) => {
  if (root !== null) return;
  const outcome = compare(parseTree(server), parseTree(client), true);
  if (outcome.isStuck) return;
  expected = outcome;

  const fresh = createRoot();
  fresh.render(createElements(parseTree(client)));
  world.settle();
  clientOnly = show(fresh.container);
  attachedInClientOnly = attached;
  attached = 0;

  const nodes = createServerNodes(parseTree(server));
  extra = nodes.slice(nodes.length - outcome.extra.length);
  const serverNodes = new Set(nodes.flatMap(collect));
  root = hydrateRoot(nodes, createElements(parseTree(client)));
  world.settle();
  kept = collect(root.container).filter(node => serverNodes.has(node)).length;
};

export const endsAsAClientRender = () =>
  root === null ||
  root.container.children
    .filter(node => !extra.includes(node))
    .map(show)
    .join('') === clientOnly;

export const leavesExtraNodes = () =>
  root === null || extra.every(node => node.parent === root!.container);

/** Each boundary that doesn't match is reported once, and nothing else is. */
export const reportsEachMismatch = () =>
  root === null ||
  (root.errors.length === expected.failures &&
    root.errors.every(error => error.kind === 'recoverable'));

/** React keeps the server's nodes, except in a boundary that doesn't match. */
export const keepsWhatMatches = () =>
  root === null || kept === expected.kept + extra.flatMap(collect).length;

export const attachesRefsOnce = () => root === null || attached === attachedInClientOnly;
