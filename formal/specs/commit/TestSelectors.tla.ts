// @mutant react-reconciler/src/ReactTestSelectors.js :: otherRect.height = targetBottom - otherTop; => void 0;
// @mutant react-reconciler/src/ReactTestSelectors.js :: matchingFibers.push(fiber); => {matchingFibers.push(fiber); stack.push(...(fiber.child === null ? [] : [fiber.child, 0]));}
import {createRoot, flushSync, React, type HostNode} from '../../src/commit-stable.ts';
import * as Selectors from '../../.source/commit/packages/react-reconciler/src/ReactTestSelectors.js';
import {parseTree, type TreeNode} from '../../src/commit-trees.ts';

/**
 * The test selectors on all small trees. `a` and `b` are elements with that name, `C` is a component
 * around its children, `h` is a hidden element, `1` is a text. The selectors are written the same
 * way: `a1` is an `a` with the text `1` in it or below it, and `:` in front means `:has(…)`.
 *
 * Four other cases are in repros/undecided/commit-test-selectors.ts.
 */
type Tree =
  | ''
  | 'a'
  | 'b(a)'
  | 'a(a)'
  | 'a(1)'
  | 'C(a)b'
  | 'C(ab)'
  | 'C(b(a1)a)'
  | 'h(a)a'
  | 'a(h(1))'
  | 'C(C(1))'
  | 'b(C(a)a)';
type Selector =
  | 'a'
  | 'b'
  | 'C'
  | '1'
  | 'aa'
  | 'ba'
  | 'Ca'
  | 'CC'
  | 'a1'
  | 'C1'
  | 'Cb1'
  | ':a'
  | ':1'
  | 'C:a'
  | 'b:1';
type Bit = 0 | 1;
type Size = 1 | 2;

const Component = ({children}: {children?: unknown}) => children;
const create = (nodes: ReadonlyArray<TreeNode>): Array<unknown> =>
  nodes.map(({type, children}, key) => {
    if (type === '1') return type;
    if (type === 'C') return React.createElement(Component, {key}, ...create(children));
    const props = {key, 'data-testname': type, hidden: type === 'h'};
    return React.createElement(type, props, ...create(children));
  });

interface Part {
  readonly name: string;
  readonly isHas: boolean;
}
const parseSelector = (selector: string): ReadonlyArray<Part> =>
  [...selector.matchAll(/(:?)(.)/g)].map(([, has, name]) => ({name, isHas: has !== ''}));
const createSelector = ({name, isHas}: Part): any => {
  if (isHas) return Selectors.createHasPseudoClassSelector([createSelector({name, isHas: false})]);
  if (name === 'C') return Selectors.createComponentSelector(Component);
  if (name === '1') return Selectors.createTextSelector(name);
  return Selectors.createTestNameSelector(name);
};

/** The nodes of a tree with the way to them. */
const getPaths = (
  nodes: ReadonlyArray<TreeNode>,
  path: ReadonlyArray<TreeNode> = [],
): Array<ReadonlyArray<TreeNode>> =>
  nodes.flatMap(node =>
    node.type === 'h' ? [] : [[...path, node], ...getPaths(node.children, [...path, node])],
  );
const isOnlyText = (nodes: ReadonlyArray<TreeNode>) => nodes.length === 1 && nodes[0].type === '1';
const matches = (node: TreeNode, {name, isHas}: Part): boolean => {
  if (isHas) {
    const part = {name, isHas: false};
    return getPaths([node]).some(path => matches(path[path.length - 1], part));
  }
  // An element that has only a text has it as its own.
  return (
    node.type === name ||
    (name === '1' && node.type !== 'C' && node.type !== 'root' && isOnlyText(node.children))
  );
};
/** Whether the parts match nodes on the way, from the outside in. One node can match several. */
const matchesPath = (path: ReadonlyArray<TreeNode>, parts: ReadonlyArray<Part>): boolean =>
  parts.length === 0 ||
  (path.length > 0 &&
    ((matches(path[0], parts[0]) && matchesPath(path, parts.slice(1))) ||
      matchesPath(path.slice(1), parts)));
/** The first element on each way down from a match. */
const getElements = (node: TreeNode): Array<TreeNode> => {
  if (node.type === 'h' || node.type === '1') return [];
  return node.type === 'C' || node.type === 'root' ? node.children.flatMap(getElements) : [node];
};

const getHosts = (nodes: ReadonlyArray<HostNode>): Array<HostNode> =>
  nodes.flatMap(node => (node.kind === 'text' ? [] : [node, ...getHosts(node.children)]));
const getTreeHosts = (nodes: ReadonlyArray<TreeNode>): Array<TreeNode> =>
  nodes.flatMap(node =>
    node.type === '1'
      ? []
      : node.type === 'C'
      ? getTreeHosts(node.children)
      : [node, ...getTreeHosts(node.children)],
  );

let problem = '';
let step = 0;

export const search = (tree: Tree, selector: Selector) => {
  if (step !== 0) return;
  step = 1;
  const nodes = parseTree(tree);
  const root = createRoot();
  flushSync(() => root.render(create(nodes)));
  const container = root.container as any;
  container.root = root.fiberRoot.current;
  const parts = parseSelector(selector);
  const found: Array<HostNode> = Selectors.findAllNodes(container, parts.map(createSelector));

  // The search starts at the root, which `:has` can match.
  const wanted = getPaths([{type: 'root', children: nodes}])
    .filter(path => matchesPath(path, parts) && !matchesPath(path.slice(0, -1), parts))
    .flatMap(path => getElements(path[path.length - 1]));
  // The elements of both trees come in the same order.
  const hosts = getHosts(root.container.children);
  const treeHosts = getTreeHosts(nodes);
  const isRight =
    found.length === wanted.length &&
    treeHosts.every((node, index) => wanted.includes(node) === found.includes(hosts[index]));
  if (!isRight) problem = `${tree} has ${wanted.length} of ${selector}, not ${found.length}`;
};

/** Two rects of an element each become the fewest rects that cover the same points. */
export const merge = (
  x: Bit,
  y: Bit,
  width: Size,
  height: Size,
  otherY: Bit,
  otherHeight: Size | 3,
) => {
  if (step !== 0) return;
  step = 1;
  const rects = [
    {x: 0, y: otherY, width: 2, height: otherHeight},
    {x, y, width, height},
  ];
  // The second rect must not stick out of the first one on both sides, see the undecided repro.
  if (y < otherY && y + height > otherY + otherHeight) return;
  const root = createRoot();
  flushSync(() =>
    root.render(rects.map((_, key) => React.createElement('a', {key, 'data-testname': 'a'}))),
  );
  const container = root.container as any;
  container.root = root.fiberRoot.current;
  rects.forEach((rect, index) => {
    container.children[index].rect = {...rect};
  });
  const merged: typeof rects = Selectors.findBoundingRects(container, [
    Selectors.createTestNameSelector('a'),
  ]);
  const covers = (list: typeof rects, left: number, top: number) =>
    list.some(
      rect =>
        left >= rect.x && left < rect.x + rect.width && top >= rect.y && top < rect.y + rect.height,
    );
  for (let left = 0; left < 4; left++) {
    for (let top = 0; top < 5; top++) {
      if (covers(rects, left, top) !== covers(merged, left, top))
        problem = `Wrong at ${left},${top}`;
    }
  }
};

export const isRight = () => problem === '';
