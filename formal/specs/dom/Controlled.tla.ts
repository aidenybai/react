// A text input, a textarea, a select and a checkbox whose value is state, in runs of any length. In a
// run two events (one but for the text input) may begin a transition, and one may come while one waits.
// `reset` leaves out the select and the checkbox: repros/bugs/dom-form-action-resets-controlled.ts.
// @mutant react-dom-bindings/src/events/ReactDOMUpdateBatching.js :: restoreStateIfNeeded(); => void 0;
// @mutant react-dom-bindings/src/client/inputValueTracking.js :: tracker.setValue(nextValue); => void 0;
// @mutant react-dom-bindings/src/client/ReactDOMInput.js :: setDefaultValue(node, getToStringValue(value)); => void 0;
// @mutant react-dom-bindings/src/client/ReactDOMTextarea.js :: node.value = newValue; => void 0;
// @mutant react-dom-bindings/src/client/ReactDOMSelect.js :: updateOptions(node, !!props.multiple, value, false); => void 0;
import {act, createRoot, forget, h, React, user, world} from '../../src/dom.ts';

type Value = 'a' | 'b';
type Answer = 'accept' | 'defer' | 'ignore';
type Kind = 'input' | 'textarea' | 'select' | 'checkbox';

/**
 * How many events of a run may begin a transition, and how many may come while one waits. Each takes a
 * number from a counter of the scheduler, so without a limit there would be no end.
 */
const limits = {late: 1};
const getDeferredLimit = () => (kind === 'input' ? 2 : 1);
let deferred = 0;
let late = 0;
const values: ReadonlyArray<Value> = ['a', 'b'];
let kind: Kind | '' = '';
/** How often `onChange` was called in the last event. */
let told = 0;
let answer: Answer = 'ignore';
/** What the last commit had, and what the state will be when no update waits. */
let state: Value = 'a';
let latest: Value = 'a';

let setState: (value: Value) => void = () => {};
const root = createRoot();
const getNode = () => root.container.firstChild.firstChild;
const read = (node: any): Value => (kind === 'checkbox' ? (node.checked ? 'b' : 'a') : node.value);
const shown = (): Value => (kind === '' ? 'a' : read(getNode()));

const onChange = (event: any) => {
  told++;
  const value = read(event.target);
  if (answer !== 'ignore') latest = value;
  if (answer === 'accept') setState(value);
  if (answer === 'defer') React.startTransition(() => setState(value));
};
const App = () => {
  const [value, set] = React.useState('a') as [Value, (value: Value) => void];
  setState = set;
  React.useLayoutEffect(() => {
    state = value;
  });
  if (kind === 'checkbox')
    return h('form', null, h('input', {type: 'checkbox', checked: value === 'b', onChange}));
  const options =
    kind === 'select'
      ? values.map(option => h('option', {key: option, value: option}, option))
      : null;
  return h('form', null, h(kind, {value, onChange}, options));
};

let isRested = true;
/** Comes between two events, so that runs of any length have few states: see `forget`. */
export const rest = () => {
  if (isRested || !world.idle) return;
  isRested = true;
  told = 0;
  forget(() => root.render(h(App)));
};
/** An event comes after a rest, or while a transition waits. */
const isReady = () => (world.idle ? isRested : late < limits.late);
const start = () => {
  if (!world.idle) late++;
  isRested = false;
  told = 0;
};

export const mount = (next: Kind) => {
  if (kind !== '') return;
  isRested = false;
  kind = next;
  act(() => root.render(h(App)));
  world.settle();
};

export const edit = (value: Value, how: Answer) => {
  if (kind === '' || value === shown() || !isReady()) return;
  if (how === 'defer' && deferred === getDeferredLimit()) return;
  start();
  if (how === 'defer') deferred++;
  answer = how;
  world.event(() => {
    if (kind === 'checkbox') getNode().click();
    else if (kind === 'select') user.choose(getNode(), values.indexOf(value));
    else user.type(getNode(), value);
  });
  answer = 'ignore';
};

export const assign = (value: Value) => {
  if (kind === '' || !isReady()) return;
  start();
  latest = value;
  act(() => setState(value));
};

/** The default follows the state, so the reset of a form changes nothing. */
export const reset = () => {
  if ((kind !== 'input' && kind !== 'textarea') || !isReady()) return;
  start();
  world.event(() => root.container.firstChild.reset());
};

/** @fair */
export const work = () => {
  // Jobs of native promises run after an action, and can leave microtasks for the next one.
  told = 0;
  if (!world.runTask()) world.runMicrotasks();
};

export const showsState = () => shown() === state;

/** @alwaysEventually */
export const settles = () => world.idle && state === latest;

/** @refines ./Controlled.tla */
export const refinesControlled = () => ({
  shown: values.indexOf(shown()) + 1,
  state: values.indexOf(state) + 1,
  latest: values.indexOf(latest) + 1,
  told,
});
