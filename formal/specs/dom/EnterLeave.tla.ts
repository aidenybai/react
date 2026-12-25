// The other root is beside the first one. In a node of the first one its elements get a leave without
// an enter: repros/bugs/dom-nested-root-leaves-twice.ts.
// @mutant react-dom-bindings/src/events/DOMPluginEventSystem.js :: if (alternate !== null && alternate === common) => if (false)
// @mutant react-dom-bindings/src/events/plugins/EnterLeaveEventPlugin.js :: isContainerMarkedAsRoot(related) => false
// @mutant react-dom-bindings/src/events/DOMPluginEventSystem.js :: if (instance === common) { => if (false) {
import {act, createRoot, Dom, h, Nodes, ReactDOM, user, world} from '../../src/dom.ts';

/** 0 is outside the window, 7 a node in 3 without listeners, and 8 the container of 6. */
type Place = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

const limit = 3;
let pointer: Place = 0;
let moves = 0;
let renders = 0;
let open: Array<number> = [];
/** Whether each `leave` was for the element that was entered last. */
let isNested = true;
/** The mouse and the pointer events must tell the same. */
let pointerOpen: Array<number> = [];

const nodes = new Nodes();
nodes[0] = null;
const listen = (element: number) => ({
  ref: (node: any) => {
    nodes[element] = node;
  },
  onMouseEnter: () => open.push(element),
  onMouseLeave: () => {
    if (open.pop() !== element) isNested = false;
  },
  onPointerEnter: () => pointerOpen.push(element),
  onPointerLeave: () => {
    if (pointerOpen.pop() !== element) isNested = false;
  },
});
const outside = Dom.document.body.appendChild(Dom.document.createElement('section'));
const root = createRoot();
let isReplaced = false;
const listenPlain = (node: any) => {
  nodes[7] = node;
};
const App = ({version}: {version: number}) =>
  h(
    'div',
    {'data-version': version, ...listen(1)},
    h(
      'div',
      listen(2),
      h('div', {key: isReplaced ? 'new' : 'old', ...listen(3)}, h('i', {ref: listenPlain})),
      ReactDOM.createPortal(h('div', listen(4), h('div', listen(5))), outside),
    ),
  );
act(() => root.render(h(App, {version: 0})));
const other = createRoot();
nodes[8] = other.container;
act(() => other.render(h('div', listen(6))));
world.settle();

/** The element of React that the place belongs to. */
const getElement = (place: Place) => (place === 7 ? 3 : place === 8 ? 0 : place);

export const move = (to: Place) => {
  if (moves === limit || to === pointer) return;
  if (getElement(to) !== getElement(pointer)) moves++;
  world.event(() => user.move(nodes[pointer], nodes[to]));
  pointer = to;
};

/** The fibers of the tree change places with their alternates, and a new one is among them. */
export const render = () => {
  if (renders === 1) return;
  renders++;
  isReplaced = pointer !== 3 && pointer !== 7;
  act(() => root.render(h(App, {version: renders})));
};

export const leavesTheLast = () => isNested && open.join() === pointerOpen.join();

export const entersOnce = () => new Set(open).size === open.length;

/** @refines ./EnterLeave.tla */
export const refinesEnterLeave = () => ({
  pointer: getElement(pointer) as number,
  open: [...open],
  moves,
});
