// The path of an event goes through a portal, into another root, or both. `container` says where the
// portal's container is in the document: outside, within the elements of its own tree, or within an
// element of the tree around it.
// @mutant react-dom-bindings/src/events/DOMPluginEventSystem.js :: node = ancestorInst = parentNode; => return;
// @mutant react-dom-bindings/src/events/DOMPluginEventSystem.js :: const captureListener = getListener(instance, captureName); => const captureListener = null;
// @mutant react-dom-bindings/src/events/DOMPluginEventSystem.js :: for (let i = dispatchListeners.length - 1; i >= 0; i--) { => for (let i = 0; i < dispatchListeners.length; i++) {
import {act, createRoot, Dom, h, React, ReactDOM, user, world} from '../../src/dom.ts';

type Layout = 'plain' | 'portal' | 'portalInside' | 'nested' | 'nestedPortal';
type Name = 'click' | 'change' | 'focus' | 'scroll';
type Handler = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

const depth = 4;
let layout: Layout | '' = '';
let calls: Array<number> = [];
let count = 0;
/** The handler that stops the propagation, 0 for none. */
let stop: Handler = 0;
let bubbles = true;

const listen = (element: number) => {
  const props: Record<string, unknown> = {};
  for (const name of ['onClick', 'onChange', 'onFocus', 'onScroll']) {
    const call = (handler: number) => (event: any) => {
      calls.push(handler);
      if (handler === stop) event.stopPropagation();
    };
    props[`${name}Capture`] = call(element);
    props[name] = call(2 * depth + 1 - element);
  }
  return props;
};
const root = createRoot();
const target: {current: any} = {current: null};

const input = () => h('input', {ref: target, ...listen(4)});
const createContainer = (): any => Dom.document.createElement('section');
/** Element 1 is around 2, 2 around 3, and 3 around the input. */
const show = () => {
  const inner = h('div', listen(3), input());
  if (layout === 'plain') root.render(h('div', listen(1), h('div', listen(2), inner)));
  if (layout === 'portal') {
    const container = Dom.document.body.appendChild(createContainer());
    root.render(h('div', listen(1), h('div', listen(2), ReactDOM.createPortal(inner, container))));
  }
  if (layout === 'portalInside') {
    // The container is a child of an element of the same tree, which isn't on React's path.
    const place: {current: any} = {current: null};
    const element = (child: any) =>
      h('main', null, h('div', listen(1), h('div', listen(2), child)), h('aside', {ref: place}));
    act(() => root.render(element(null)));
    const container = place.current.appendChild(createContainer());
    root.render(element(ReactDOM.createPortal(inner, container)));
  }
  if (layout === 'nested' || layout === 'nestedPortal') {
    // Another root in an element of the first one, whose handlers come from the native event.
    const place: {current: any} = {current: null};
    act(() => root.render(h('div', listen(1), h('div', {ref: place, ...listen(2)}))));
    const other = createRoot(place.current.appendChild(createContainer()));
    if (layout === 'nested') other.render(inner);
    else {
      const container = place.current.appendChild(createContainer());
      other.render(h('div', null, ReactDOM.createPortal(inner, container)));
    }
  }
};

export const open = (next: Layout) => {
  if (layout !== '') return;
  layout = next;
  act(show);
  world.settle();
};

export const fire = (name: Name, handler: Handler) => {
  if (layout === '' || count === 1) return;
  // Each root has an `onChange` of its own, which the edits of a root inside it don't reach:
  // repros/undecided/dom-onchange-skips-the-outer-root.ts.
  if (name === 'change' && (layout === 'nested' || layout === 'nestedPortal')) return;
  count++;
  calls = [];
  stop = handler;
  const node = target.current;
  world.event(() => {
    if (name === 'click') node.click();
    if (name === 'change') user.type(node, 'a');
    if (name === 'focus') node.focus();
    if (name === 'scroll') node.dispatchEvent(new Dom.Event('scroll'));
  });
  bubbles = name !== 'scroll';
};

/** @refines ./Dispatch.tla */
export const refinesDispatch = () => ({calls: [...calls], stop: stop as number, bubbles, count});
