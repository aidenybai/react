// A form with an async action, and a button with another one. The field is uncontrolled, so it goes
// back to its default when the last action has ended. Runs have any number of edits and of prevented
// submissions, and two that call an action.
// @heap 8000
// @mutant react-dom-bindings/src/events/plugins/FormActionEventPlugin.js :: action = submitterAction; => void 0;
// @mutant react-dom-bindings/src/events/plugins/FormActionEventPlugin.js :: if (nativeEvent.defaultPrevented) { => if (false) {
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: form.reset(); => void 0;
import {
  act,
  createRoot,
  Deferred,
  forget,
  h,
  Nodes,
  React,
  ReactDOM,
  user,
  window,
  world,
} from '../../src/dom.ts';

type Text = '' | 'a';
type Way = 'enter' | 'button' | 'plainButton' | 'prevented';
type Slot = 1 | 2;

const texts: ReadonlyArray<string> = ['', 'a'];
/** The text and the action of the submission in each slot. */
let running: ReadonlyArray<readonly [number, number]> = [];
/** The Scheduler counts its tasks, and each submission is one, so a run has a limit of them. */
const limit = 2;
let sent = 0;
/** Each entry ends the action of a slot. */
const ends = new Nodes<Deferred>();
let isPrevented = false;
let hasButtonName = false;
/** What the last call of an action got. */
let last: readonly [number, number] = [0, 0];
let problem = '';

const none = [0, 0] as const;
const run = (action: number) => (data: any) => {
  last = [texts.indexOf(data.get('field')) + 1, action];
  const slot = running.findIndex(entry => entry[0] === 0);
  running = running.map((entry, index) => (index === slot ? last : entry));
  sent++;
  hasButtonName = data.get('plain') !== null;
  const end = new Deferred();
  ends[slot + 1] = end;
  return end;
};
const formAction = run(1);
const buttonAction = run(2);
const Status = () => {
  const {pending, data} = (ReactDOM as any).useFormStatus();
  return h('output', null, pending ? String(texts.indexOf(data.get('field')) + 1) : '0');
};
running = [none, none];
const root = createRoot();
const render = () =>
  root.render(
    h(
      'form',
      {
        action: formAction,
        onSubmit: (event: any) => {
          if (isPrevented) event.preventDefault();
        },
      },
      h('input', {name: 'field'}),
      h('button', {formAction: buttonAction}),
      h('button', {name: 'plain', value: 'yes'}),
      h(Status),
    ),
  );
act(render);
world.settle();
const form = root.container.firstChild;
const field = form.childNodes[0];
const button = form.childNodes[1];
const plainButton = form.childNodes[2];
const output = form.childNodes[3];

const isEnded = () => running.every(entry => entry[0] === 0);
const isQuiet = () => output.textContent === '0' && isEnded() && world.idle;
let isRested = false;
/** Comes between two events, so that runs of any length have few states: see `forget`. */
export const rest = () => {
  if (isRested || !isQuiet()) return;
  isRested = true;
  forget(render);
  last = none;
};
const start = () => {
  isRested = false;
  last = none;
};
export const type = (text: Text) => {
  if (field.value === text || (isQuiet() && !isRested)) return;
  start();
  world.event(() => user.type(field, text));
};

export const submit = (way: Way) => {
  if (sent === limit || (isQuiet() && !isRested)) return;
  // These two are about one submission, so they come at rest only.
  if (!isRested && (way === 'plainButton' || way === 'prevented')) return;
  start();
  hasButtonName = false;
  isPrevented = way === 'prevented';
  const before = sent;
  world.event(() => {
    if (way === 'button') button.click();
    else if (way === 'plainButton') plainButton.click();
    else form.requestSubmit();
  });
  isPrevented = false;
  if (hasButtonName !== (way === 'plainButton')) problem = 'the button is wrong in the data';
  if (sent - before !== (way === 'prevented' ? 0 : 1)) problem = 'not called once';
  if (way !== 'prevented' && last[1] !== (way === 'button' ? 2 : 1))
    problem = 'the action of another button';
};

export const end = (slot: Slot) => {
  if (running[slot - 1][0] === 0) return;
  start();
  running = running.map((entry, index) => (index === slot - 1 ? none : entry));
  const wait = ends[slot];
  delete ends[slot];
  world.event(() => wait.resolve());
};

/** @fair */
export const work = () => {
  const wasPending = output.textContent !== '0';
  // Jobs of native promises run after an action, and can leave microtasks for the next one.
  if (!world.runTask()) world.runMicrotasks();
  if (wasPending && output.textContent === '0' && field.value !== '')
    problem = 'the form is not reset';
};

/** React never lets the browser navigate when there is an action. */
export const staysOnThePage = () => window.navigations === 0 && root.errors.length === 0;

export const sendsWhatIsDue = () => problem === '';

/** @alwaysEventually */
export const settles = () => world.idle && (!isEnded() || output.textContent === '0');

/** @refines ./FormAction.tla */
export const refinesFormAction = () => ({
  text: texts.indexOf(field.value) + 1,
  running: running.map(entry => [...entry]),
  status: Number(output.textContent),
});
