// A text input, a textarea and a checkbox with a default. The default of a <select> is only read
// when it mounts, so its action `change` does nothing and `reset` goes back to the first one.
// `edit` leaves out the same value again after a reset: React doesn't call `onChange` for it, see
// repros/bugs/dom-form-reset-loses-onchange.ts.
// @mutant react-dom-bindings/src/client/ReactDOMInput.js :: } else if (defaultValue != null) { => } else if (false) {
// @mutant react-dom-bindings/src/client/ReactDOMInput.js :: node.checked = !!initialChecked; => void 0;
// @mutant react-dom-bindings/src/client/ReactDOMTextarea.js :: node.defaultValue = toString(getToStringValue(defaultValue)); => node.defaultValue = '';
import {act, createRoot, document, forget, h, user, world} from '../../src/dom.ts';

type Value = 'a' | 'b';
type Kind = 'input' | 'textarea' | 'select' | 'checkbox';

const values: ReadonlyArray<Value> = ['a', 'b'];
let kind: Kind | '' = '';
/** How often `onChange` was called in the last event. */
let told = 0;
let fallback: Value = 'a';
/** The Scheduler counts its tasks, and each removal is one, so a run has a limit of them. */
let instance: 0 | 1 = 0;
/** What the control showed before a reset, until the next edit. */
let beforeReset: Value | '' = '';

const root = createRoot();
const getNode = () => root.container.firstChild.firstChild;
const read = (node: any): Value => (kind === 'checkbox' ? (node.checked ? 'b' : 'a') : node.value);
const shown = (): Value => (kind === '' ? 'a' : read(getNode()));
const onChange = () => {
  told++;
};
const render = () => {
  const props =
    kind === 'checkbox'
      ? {type: 'checkbox', defaultChecked: fallback === 'b'}
      : {defaultValue: fallback};
  const options =
    kind === 'select'
      ? values.map(option => h('option', {key: option, value: option}, option))
      : null;
  const type = kind === 'checkbox' ? 'input' : kind;
  root.render(h('form', null, h(type, {key: instance, onChange, ...props}, options)));
};
const show = () => {
  act(render);
  world.settle();
};
let isRested = true;
/** Comes between two events, so that runs of any length have few states: see `forget`. */
export const rest = () => {
  if (isRested) return;
  isRested = true;
  // React holds on to the element with the focus, also after it is gone.
  world.event(() => document.activeElement?.blur());
  told = 0;
  forget(render);
};

export const mount = (next: Kind) => {
  if (kind !== '') return;
  isRested = false;
  kind = next;
  show();
};

export const edit = (value: Value) => {
  if (!isRested || kind === '' || value === shown()) return;
  if (value === beforeReset && kind !== 'select') return;
  beforeReset = '';
  isRested = false;
  world.event(() => {
    if (kind === 'checkbox') getNode().click();
    else if (kind === 'select') user.choose(getNode(), values.indexOf(value));
    else user.type(getNode(), value);
  });
};

export const change = (value: Value) => {
  if (!isRested || kind === '' || kind === 'select' || value === fallback) return;
  isRested = false;
  fallback = value;
  show();
};

/** Another element of the same kind takes the place of the first, once. */
export const replace = () => {
  if (!isRested || kind === '' || instance === 1) return;
  isRested = false;
  beforeReset = '';
  instance = 1;
  show();
};

export const reset = () => {
  if (!isRested || kind === '') return;
  isRested = false;
  if (beforeReset === '') beforeReset = shown();
  world.event(() => root.container.firstChild.reset());
};

/** @refines ./Uncontrolled.tla */
export const refinesUncontrolled = () => ({
  shown: values.indexOf(shown()) + 1,
  fallback: values.indexOf(fallback) + 1,
  told,
});
