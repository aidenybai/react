// Three kinds of controls that change places. Moving a node in the DOM takes the focus from it.
// @mutant react-dom-bindings/src/client/ReactInputSelection.js :: priorFocusedElem.focus(); => void 0;
// @mutant react-dom-bindings/src/events/ReactDOMEventListener.js :: if (!_enabled) { => if (false) {
import {act, createRoot, document, Dom, flushSync, forget, h, Nodes, world} from '../../src/dom.ts';

type Input = 1 | 2 | 3;
/** Between these an input comes, goes, or moves in either direction, with and without others. */
type Order = '' | '1' | '21' | '123' | '231' | '321';

let order: ReadonlyArray<number> = [1, 2, 3];
/** How often `onFocus` was called in the last event. */
let told = 0;
/** The Scheduler counts its tasks, and each removal is one, so a run has a limit of them. */
const limit = 1;
let removed = 0;

const root = createRoot();
const nodes = new Nodes();
const listen = (input: Input) => ({
  key: input,
  ref: (node: any) => {
    nodes[input] = node;
  },
  onFocus: () => {
    told++;
  },
  onBlur: () => {
    told += 0;
  },
});
const show = () => {
  const elements: Record<number, any> = {
    1: h('input', {...listen(1), defaultValue: 'ab'}),
    // The one with the focus can be deep in what moves.
    2: h('p', {key: 2}, h('textarea', {...listen(2), defaultValue: 'ab'})),
    3: h('input', {...listen(3), type: 'search', defaultValue: 'ab'}),
  };
  root.render(order.map(input => elements[input]));
};
act(show);
world.settle();
const getFocus = () => [1, 2, 3].find(input => nodes[input] === document.activeElement) ?? 0;
const read = () => {
  const focus = getFocus();
  return [focus, focus === 0 ? 0 : (nodes[focus].selectionStart as number)] as const;
};
/** The focus and where its selection begins after the last action. */
let seen = read();
let problem = '';
/** Ends each action, so that runs of any length have few states: see `forget`. It must change nothing. */
const rest = () => {
  seen = read();
  // React holds on to an element that went with the focus, until the focus leaves another.
  if (seen[0] === 0)
    world.event(() => root.container.dispatchEvent(new Dom.Event('focusout', {bubbles: true})));
  // The selection of the others doesn't matter, and all of them would make many states.
  for (const input of [1, 2, 3]) if (input !== seen[0]) nodes[input]?.setSelectionRange(0, 0);
  forget(show);
  if (read().join() !== seen.join()) problem = 'another render moves the focus';
};
rest();
rest();

const update = (next: Order, run: (show: () => void) => void) => {
  const list = next.split('').map(Number);
  if (order.some(input => !list.includes(input))) {
    if (removed === limit) return;
    removed++;
  }
  told = 0;
  order = list;
  run(show);
  world.runMicrotasks();
  world.settle();
  rest();
};

export const render = (next: Order) => {
  update(next, flushSync);
};

export const renderInEvent = (next: '321') => {
  update(next, act);
};

export const enter = (input: Input) => {
  const node = nodes[input];
  if (node == null) return;
  told = 0;
  world.event(() => node.focus());
  // Only `b` of `ab`, which no browser selects by itself.
  node.setSelectionRange(1, 2);
  rest();
};

export const staysAsItIs = () => problem === '';

/** @refines ./Focus.tla */
export const refinesFocus = () => ({order: [...order], focus: seen[0], caret: seen[1], told});
