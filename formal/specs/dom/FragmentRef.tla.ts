// Children of a <Fragment>: an element, one in a component, one in an <Activity>, and one with an
// element in it, which must have nothing. Item 1 is a listener, 2 one with `once`, 3 an observer.
// What is hidden is no child. Children that come or move while they are hidden are left out:
// https://github.com/react/react/issues/38841.
// @mutant react-reconciler/src/ReactFiberFragmentInstance.js :: deleteChildFromFragmentInstance(fiber.stateNode, fragmentInstance); => void 0;
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: listeners.splice(index, 1); => void 0;
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: this._observers.add(observer); => void 0;
import {act, createRoot, Dom, h, Nodes, React, world} from '../../src/dom.ts';

type Item = 1 | 2 | 3;
type Child = 1 | 2 | 3 | 4;

const limit = 4;
let steps = 0;
let problem = '';
let children: ReadonlyArray<Child> = [1, 2];
/** Whether the <Activity> of child 3 hides it. */
let isHidden = false;
let added: ReadonlyArray<Item> = [];
/** How often the listeners were called for the last event. */
let calls: Array<Item> = [];
const nodes = new Nodes();
const fragment: {current: any} = {current: null};

const getVisible = () => children.filter(child => child !== 3 || !isHidden);

const observer = {
  rootMargin: '0px',
  observe: (node: any) => {
    node.isObserved = true;
  },
  unobserve: (node: any) => {
    node.isObserved = false;
  },
};
const listener = () => {
  calls.push(1);
};
const onceListener = () => {
  calls.push(2);
};

const refs = [1, 2, 3, 4].map(child => (node: any) => {
  if (node !== null) nodes[child] = node;
});
const Component = () => h('b', {ref: refs[1]});
const Hideable = () =>
  h(React.Activity, {mode: isHidden ? 'hidden' : 'visible'}, h('i', {ref: refs[2]}));
const elements: Record<Child, () => any> = {
  1: () => h('a', {key: 1, ref: refs[0]}),
  2: () => h(Component, {key: 2}),
  3: () => h(Hideable, {key: 3}),
  4: () => h('p', {key: 4, ref: refs[3]}, h('u')),
};
const root = createRoot();
const show = () => {
  act(() =>
    root.render(
      h(
        'main',
        null,
        h('s'),
        h(
          React.Fragment,
          {ref: fragment},
          children.map(child => elements[child]()),
        ),
      ),
    ),
  );
  world.settle();
  // The observer lets go of a removed child after the next paint.
  while (world.runTimer()) world.settle();
};
show();

export const toggle = (child: Child) => {
  if (steps === limit) return;
  steps++;
  if (child === 3) isHidden = false;
  children = children.includes(child)
    ? children.filter(other => other !== child)
    : [...children, child];
  show();
};

/** Hides child 3, or shows it again. */
export const hide = () => {
  if (steps === limit || !children.includes(3)) return;
  steps++;
  isHidden = !isHidden;
  show();
};

export const reverse = () => {
  if (steps === limit || isHidden) return;
  steps++;
  children = [...children].reverse();
  show();
};

export const add = (item: Item) => {
  if (steps === limit || added.includes(item)) return;
  steps++;
  added = [...added, item].sort();
  if (item === 1) fragment.current.addEventListener('x', listener);
  if (item === 2) fragment.current.addEventListener('x', onceListener, {once: true});
  if (item === 3) fragment.current.observeUsing(observer);
};

export const remove = (item: Item) => {
  if (steps === limit || !added.includes(item)) return;
  steps++;
  added = added.filter(other => other !== item);
  if (item === 1) fragment.current.removeEventListener('x', listener);
  if (item === 2) fragment.current.removeEventListener('x', onceListener, {once: true});
  if (item === 3) fragment.current.unobserveUsing(observer);
};

/** The listener with `once` goes from all children when one of them has the event. */
export const fire = (child: Child) => {
  if (steps === limit || !getVisible().includes(child)) return;
  steps++;
  calls = [];
  const expected = added.filter(item => item !== 3).join();
  nodes[child].dispatchEvent(new Dom.Event('x', {bubbles: true}));
  added = added.filter(item => item !== 2);
  if ([...calls].sort().join() !== expected) problem = `called ${calls} for ${expected}`;
};

export const callsEachOnce = () => problem === '';

/** The elements beside, around and inside the children have nothing. */
export const staysInTheFragment = () =>
  root.container
    .querySelectorAll('main, s, u')
    .every((node: any) => node.listeners.x === undefined && node.isObserved !== true);

const getAttached = (child: Child): Set<number> => {
  const node = nodes[child];
  const items = new Set<number>();
  if (node === undefined) return items;
  // Listeners don't tell what they are, but the one with `once` is a wrapper.
  for (const entry of node.listeners.x ?? []) items.add(entry.listener === listener ? 1 : 2);
  if (node.isObserved === true) items.add(3);
  return items;
};

/** Each child has all of it, and what left the fragment has nothing. */
export const attachesAll = () =>
  ([1, 2, 3, 4] as const).every(
    child =>
      [...getAttached(child)].sort().join() === (getVisible().includes(child) ? added.join() : ''),
  );

/** @refines ./FragmentRef.tla */
export const refinesFragmentRef = () => ({
  children: new Set(getVisible() as ReadonlyArray<number>),
  added: new Set(added as ReadonlyArray<number>),
  attached: [getAttached(1), getAttached(2), getAttached(3), getAttached(4)],
});
