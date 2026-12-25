// Four submissions of a form that overlap in any way, one more than FormAction can have twice over: that
// one has all moments of React's work, this one lets React finish after each event. The status is
// pending, and the field keeps its text, until every action has ended, in any order.
// @mutant react-reconciler/src/ReactFiberAsyncAction.js :: if (--currentEntangledPendingCount === 0) { => if (--currentEntangledPendingCount >= 0) {
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: form.reset(); => void 0;
import {act, createRoot, Deferred, h, Nodes, ReactDOM, user, world} from '../../src/dom.ts';

type Submission = 1 | 2 | 3 | 4;
type State = 'none' | 'runs' | 'ended';
let states: ReadonlyArray<State> = ['none', 'none', 'none', 'none'];
/** Each entry ends the action of a submission. */
const ends = new Nodes<Deferred>();
/** What the actions got: the number of the form's or button's action, and the text. */
let calls = '';

const run = (name: string) => (data: any) => {
  const submission = states.indexOf('none');
  calls += `${name}${data.get('field')} `;
  states = states.map((state, index) => (index === submission ? 'runs' : state));
  const end = new Deferred();
  ends[submission + 1] = end;
  return end;
};
const Status = () => {
  const {pending, data} = (ReactDOM as any).useFormStatus();
  return h('output', null, pending ? data.get('field') : 'none');
};
const root = createRoot();
act(() =>
  root.render(
    h(
      'form',
      {action: run('form')},
      h('input', {name: 'field'}),
      h('button', {formAction: run('button')}),
      h(Status),
    ),
  ),
);
world.settle();
const getNode = (index: number) => root.container.firstChild.childNodes[index];
const getText = () => getNode(0).value;
const getStatus = () => getNode(2).textContent;

const isOver = () => !states.includes('runs');
/** The first and the third are of the form, the others of the button, each with a text of its own. */
export const submit = () => {
  const submission = states.indexOf('none') + 1;
  if (submission === 0 || !world.idle || (isOver() && getStatus() !== 'none')) return;
  world.event(() => user.type(getNode(0), `${submission}`));
  world.event(() =>
    submission % 2 === 0 ? getNode(1).click() : root.container.firstChild.requestSubmit(),
  );
  world.settle();
};
export const end = (submission: Submission) => {
  if (states[submission - 1] !== 'runs') return;
  states = states.map((state, index) => (index === submission - 1 ? 'ended' : state));
  const wait = ends[submission]!;
  delete ends[submission];
  world.event(() => wait.resolve());
  world.settle();
};
/** @fair */
export const work = () => {
  if (world.idle) return;
  world.runMicrotasks();
  world.settle();
};

export const callsEach = () =>
  'form1 button2 form3 button4 '.startsWith(calls) &&
  calls.split(' ').length - 1 === states.filter(state => state !== 'none').length &&
  root.errors.length === 0;
/** The status and the field are those of the last submission as long as one runs. */
export const isPendingWhileRunning = () => {
  const sent = `${states.filter(state => state !== 'none').length}`;
  return isOver() || (getStatus() === sent && getText() === sent);
};
/** The fields go back to their defaults with the status. */
export const isReset = () => getStatus() !== 'none' || getText() === '';
/** @alwaysEventually */
export const settles = () =>
  world.idle && (!isOver() || (getStatus() === 'none' && getText() === ''));
