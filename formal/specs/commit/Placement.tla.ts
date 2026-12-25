// @mutant react-reconciler/src/ReactFiberCommitHostEffects.js :: if (!(node.flags & Placement)) { => if (true) {
// @mutant react-reconciler/src/ReactFiberCommitHostEffects.js :: insertBefore(parent, stateNode, before); => appendChild(parent, stateNode);
import {
  createRoot,
  flushSync,
  Host,
  React,
  show,
  world,
  type HostNode,
} from '../../src/commit-stable.ts';

/**
 * A list of three keys in front of a node that stays. The key `b` renders two nodes. A list goes to
 * any other list, and `observe` takes the insertions of the commit one at a time.
 */
type Key = 'a' | 'b' | 'c';
type List = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15;
const lists: ReadonlyArray<string> = ',a,b,c,ab,ba,ac,ca,bc,cb,abc,acb,bac,bca,cab,cba'.split(',');

const Two = ({name}: {name: string}) => [
  React.createElement(`${name}1`, {key: 1}),
  React.createElement(`${name}2`, {key: 2}),
];
const App = ({list}: {list: string}) =>
  React.createElement(
    'p',
    null,
    [...list].map(key =>
      key === 'b'
        ? React.createElement(Two, {key, name: key})
        : React.createElement(key, {key, value: key}),
    ),
    React.createElement('z'),
  );
/** The nodes of a list, in the order of the tree. */
const getNodes = (list: string): ReadonlyArray<string> => [
  ...[...list].flatMap(key => (key === 'b' ? ['b1', 'b2'] : [key])),
  'z',
];

const root = createRoot();
const parent = () => root.container.children[0];
const getOrder = (): Array<string> => parent().children.map(node => node.type!);

let stage: 'mount' | 'update' | 'done' = 'mount';
let nodes: ReadonlyArray<string> = [];
/** The order in the parent after each insertion that `observe` has not taken. */
let steps: Array<{node: string; order: Array<string>}> = [];
let order: ReadonlyArray<string> = [];

export const mount = (list: List) => {
  if (stage !== 'mount') return;
  stage = 'update';
  nodes = getNodes(lists[list]);
  flushSync(() => root.render(React.createElement(App, {list: lists[list]})));
  order = getOrder();
};

export const update = (list: List) => {
  if (stage !== 'update') return;
  stage = 'done';
  const next = getNodes(lists[list]);
  Host.host.log = [];
  flushSync(() => root.render(React.createElement(App, {list: lists[list]})));
  steps = Host.host.log;
  Host.host.log = null;
  // React removes the deleted nodes before it places any.
  order = order.filter(node => next.includes(node));
  nodes = next;
};

/** @fair */
export const observe = () => {
  const step = steps.shift();
  if (step !== undefined) order = step.order;
};

export const endsAsAMount = () =>
  stage === 'mount' ||
  steps.length > 0 ||
  (order.join() === nodes.join() && getOrder().join() === nodes.join());

/** @refines ./Placement.tla */
export const refinesPlacement = () => {
  const place = (node: string) => nodes.indexOf(node) + 1;
  return {
    count: nodes.length,
    here: new Set(order.map(place)),
    before: new Set(
      order.flatMap((first, index) =>
        order.slice(index + 1).map((second): [number, number] => [place(first), place(second)]),
      ),
    ),
    todo: new Set(steps.map(step => place(step.node))),
  };
};
