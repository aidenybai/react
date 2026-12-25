// @mutant react-reconciler/src/ReactFiberConcurrentUpdates.js :: parent.childLanes = mergeLanes(parent.childLanes, lane); => parent.childLanes = parent.childLanes;
// @mutant react-reconciler/src/ReactFiberCompleteWork.js :: completedWork.childLanes = newChildLanes; => completedWork.childLanes = 0;
import {
  atPriority,
  createRoot,
  flushSync,
  React,
  SYNC,
  world,
  type HostNode,
} from '../../src/tree.ts';

/** The tree of the components, by their parents. The first is the root. */
const parents = [0, 1, 2, 1];
const count = parents.length;

type Event = 1 | 2;
type How = 'sync' | 'transition';

const dispatch: Array<(event: Event) => void> = [];
const add = (events: ReadonlyArray<number>, event: number) => [...events, event];

/** It renders its children only when it has work or some child has: its props never change. */
const Component = React.memo(({node}: {node: number}) => {
  const [events, setEvents] = React.useReducer(add as any, []) as [Array<number>, any];
  dispatch[node - 1] = setEvents;
  return React.createElement(
    'i',
    {value: events},
    parents.map((parent, index) =>
      parent === node ? React.createElement(Component as any, {key: index, node: index + 1}) : null,
    ),
  );
});

const root = createRoot();
flushSync(() => root.render(React.createElement(Component as any, {node: 1})));
world.settle();

let sent: ReadonlyArray<ReadonlyArray<number>> = [[], []];
/** Whether React has put the lanes of the last event in the tree, as each render does first. */
let isMarked = true;

const send = (how: How, nodes: ReadonlyArray<number>) => {
  const event = sent.findIndex(targets => targets.length === 0) + 1;
  if (event === 0) return;
  sent = sent.map((targets, index) => (index === event - 1 ? nodes : targets));
  const update = () => {
    for (const node of nodes) dispatch[node - 1](event as Event);
  };
  isMarked = false;
  world.event(() => {
    if (how === 'transition') React.startTransition(update);
    else atPriority(SYNC, update);
  });
};

const targets = {root: [1], leaf: [3], both: [2, 4], leaves: [3, 4]};

export const update = (how: How, target: 'root' | 'leaf' | 'both' | 'leaves') => {
  send(how, targets[target]);
};

/** @fair */
export const run = () => {
  if (world.runTask()) isMarked = true;
};

export const runUntilPaint = (reads: 6 | 7 | 8) => {
  world.runTask(0, reads);
};

const getShown = (): Array<ReadonlyArray<number>> => {
  const shown: Array<ReadonlyArray<number>> = [];
  const visit = (node: HostNode) => {
    shown.push(node.value);
    node.children.forEach(visit);
  };
  visit(root.container.children[0]);
  return shown;
};

const getOwn = () => {
  const shown = getShown();
  return shown.map((events, index) =>
    [1, 2].filter(event => sent[event - 1].includes(index + 1) && !events.includes(event)),
  );
};

/** `childLanes` of each fiber has the lanes of all the fibers below it. */
export const childLanesCoverTheTree = () => {
  if (!isMarked) return true;
  const covers = (fiber: any): boolean => {
    for (let child = fiber.child; child !== null; child = child.sibling) {
      const lanes = child.lanes | child.childLanes;
      if ((fiber.childLanes & lanes) !== lanes || !covers(child)) return false;
    }
    return true;
  };
  return covers(root.fiberRoot.current);
};

/** @eventuallyAlways */
export const finishes = () => world.idle && getOwn().every(events => events.length === 0);

/** @refines ./ChildLanes.tla */
export const refinesChildLanes = () => {
  const own = getOwn();
  const below = own.map(() => new Set<number>());
  for (let node = count; node > 1; node--) {
    for (const event of [...own[node - 1], ...below[node - 1]])
      below[parents[node - 1] - 1].add(event);
  }
  return {
    parent: parents,
    sent: sent.map(nodes => new Set(nodes)),
    own: own.map(events => new Set(events)),
    below,
    shown: getShown().map(events => new Set(events)),
  };
};
