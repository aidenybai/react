// A text field whose value is state, with four transitions in a run that wait together or not: twice as
// many as Controlled has, which has all moments of React's work, while here React finishes at once. One more edit is urgent. The
// field shows the state after each event: what the user types stays only when the state takes it.
// @mutant react-dom-bindings/src/events/ReactDOMUpdateBatching.js :: restoreStateIfNeeded(); => void 0;
import {act, createRoot, h, React, user, world} from '../../src/dom.ts';

type Value = 'a' | 'b';
type Answer = 'accept' | 'defer' | 'ignore';
const limits = {deferred: 4, accepted: 1};
const counts = {deferred: 0, accepted: 0};
let answer: Answer = 'ignore';
/** What was committed last, and what the state will be when no update waits. */
let state = 'a';
let latest = 'a';
const App = () => {
  const [value, setValue] = React.useState('a');
  React.useLayoutEffect(() => {
    state = value;
  });
  return h('input', {
    value,
    onChange: (event: any) => {
      const next = event.target.value;
      if (answer === 'accept') setValue(next);
      if (answer === 'defer') React.startTransition(() => setValue(next));
    },
  });
};
const root = createRoot();
act(() => root.render(h(App)));
world.settle();
const field = root.container.firstChild;

export const type = (value: Value, how: Answer) => {
  if (field.value === value) return;
  if (how === 'defer' && counts.deferred++ === limits.deferred) return void counts.deferred--;
  if (how === 'accept' && counts.accepted++ === limits.accepted) return void counts.accepted--;
  answer = how;
  if (how !== 'ignore') latest = value;
  world.event(() => user.type(field, value));
};
/** @fair */
export const work = () => {
  if (world.tasks.length > 0) world.settle();
  else world.runMicrotasks();
};

export const showsTheState = () => field.value === state && root.errors.length === 0;
/** @alwaysEventually */
export const settles = () => world.idle && state === latest;
