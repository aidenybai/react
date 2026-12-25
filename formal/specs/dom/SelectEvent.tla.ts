// The events that a browser fires for the keys and the mouse. `selectionchange` goes to the document
// here. The one that goes to the field is lost:
// repros/bugs/dom-onselect-ignores-selectionchange-of-inputs.ts.
// @mutant react-dom-bindings/src/events/plugins/SelectEventPlugin.js :: lastSelection = currentSelection; => void 0;
// @mutant react-dom-bindings/src/events/plugins/SelectEventPlugin.js :: mouseDown = true; => void 0;
// @mutant react-dom-bindings/src/events/plugins/SelectEventPlugin.js :: mouseDown || => false ||
import {act, createRoot, document, Dom, h, world} from '../../src/dom.ts';

type Range = 1 | 2 | 3;
type Field = 'input' | 'textarea';

const limit = 4;
let field: Field | '' = '';
let steps = 0;
let calls = 0;
let told = 0;
let isDragging = false;

const ranges: Record<Range, readonly [number, number]> = {1: [0, 0], 2: [0, 1], 3: [1, 1]};
const root = createRoot();
const getNode = () => root.container.firstChild;
const getRange = (): number => {
  if (field === '') return 1;
  const {selectionStart, selectionEnd} = getNode();
  return selectionStart === 1 ? 3 : selectionEnd === 1 ? 2 : 1;
};
const isFocused = () => field !== '' && document.activeElement === getNode();

const fire = (type: string, target = getNode()) =>
  world.event(() => target.dispatchEvent(new Dom.Event(type, {bubbles: true})));
const select = (range: Range) => getNode().setSelectionRange(...ranges[range]);
const isPossible = () => field !== '' && steps < limit;

export const mount = (next: Field) => {
  if (field !== '') return;
  field = next;
  const onSelect = (event: any) => {
    if (event.target !== getNode()) throw new Error('another target');
    calls++;
    told = getRange();
  };
  act(() => root.render(h(field, {defaultValue: 'a', onSelect})));
  world.settle();
  select(1);
};

export const toggleFocus = () => {
  if (!isPossible()) return;
  steps++;
  told = 0;
  world.event(() => (isFocused() ? getNode().blur() : getNode().focus()));
};

export const selectByKey = (range: Range, way: 'keyup' | 'keydown' | 'selectionchange') => {
  if (!isPossible() || !isFocused()) return;
  steps++;
  select(range);
  fire(way, way === 'selectionchange' ? document : getNode());
};

export const press = () => {
  if (!isPossible()) return;
  steps++;
  isDragging = true;
  fire('mousedown');
};

export const drag = (range: Range) => {
  if (!isPossible() || !isDragging) return;
  steps++;
  select(range);
  fire('selectionchange', document);
};

export const release = (way: 'mouseup' | 'contextmenu' | 'dragend', isOutside: boolean) => {
  if (!isPossible()) return;
  steps++;
  isDragging = false;
  // The mouse can go up anywhere in the root.
  fire(way, isOutside ? root.container : getNode());
};

/** @refines ./SelectEvent.tla */
export const refinesSelectEvent = () => ({
  isFocused: isFocused(),
  isDragging,
  range: getRange(),
  told,
  calls,
  steps,
});
