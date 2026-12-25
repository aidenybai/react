// @mutant react-reconciler/src/ReactChildFiber.js :: existingChildren.set(-existingChild.index - 1, existingChild); => existingChildren.set(-existingChild.index - 2, existingChild);
import {createRoot, flushSync, React, world, type HostNode} from '../../src/treeExperimental.ts';
import {check} from '../../src/World.ts';

/**
 * A list with items that have `React.optimisticKey` gets the real items. A real
 * key keeps the state of the item that had it. Only when there is none, it takes
 * the state of the optimistic item at its index, and from then on this state
 * follows the real key.
 *
 * A list that becomes a single element is not a part of this: there the first
 * optimistic item is taken, at any index and before the item with the real key.
 */
type Slot = 'a' | 'b' | 'optimistic' | 'none';
type Real = 'a' | 'b' | 'c' | 'none';

const {createElement} = React;
const Item = ({id}: {id: string}) => createElement('item', {value: id});
const make = (slot: Slot | Real) =>
  slot === 'none'
    ? null
    : createElement(Item, {key: slot === 'optimistic' ? React.optimisticKey : slot, id: slot});

const root = createRoot();
let step = 0;
/** The node of each slot of the last render, which has the state of its item. */
let slots: ReadonlyArray<{slot: Slot | Real; node: HostNode | null}> = [];

const render = (first: Slot | Real, second: Slot | Real) => {
  const before = slots;
  const wanted = [first, second];
  flushSync(() => root.render(wanted.map(make)));
  world.settle();
  const nodes = [...root.container.children];
  slots = wanted.map(slot => ({slot, node: slot === 'none' ? null : nodes.shift()!}));
  check(nodes.length === 0, 'A node is left');
  slots.forEach(({slot, node}, index) => {
    if (node === null) return;
    check(node.value === slot, `The node ${index} shows ${node.value}`);
    const same = before.find(other => other.slot === slot && slot !== 'optimistic');
    const there = before[index]?.slot === 'optimistic' ? before[index] : undefined;
    const expected = (same ?? there)?.node;
    const names = `${before.map(other => other.slot)} to ${wanted}`;
    check(
      expected === undefined ? !before.some(other => other.node === node) : node === expected,
      `The node ${index} of ${names} has the state of another item`,
    );
  });
};
const isValid = (first: Slot | Real, second: Slot | Real) =>
  first !== second || first === 'none' || first === 'optimistic';

export const start = (first: Slot, second: Slot) => {
  if (step !== 0 || !isValid(first, second)) return;
  step = 1;
  render(first, second);
};

/** The real items arrive, and later the two change places. */
export const confirm = (first: Real, second: Real) => {
  if (step !== 1 || !isValid(first, second)) return;
  step = 2;
  render(first, second);
  render(second, first);
};
