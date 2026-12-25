// @mutant react-reconciler/src/ReactFiberHooks.js :: currentlyRenderingFiber.flags |= FormReset; => (FormReset);
/**
 * `useFormStatus`: "`pending`: If `true`, this means the parent `<form>` is
 * pending submission." "`data`: the data the parent `<form>` is submitting." A
 * form resets when its action is done.
 */
import {
  Component,
  createRoot,
  dispatch,
  flushSync,
  host,
  React,
  Reconciler,
  world,
} from '../../src/reconciler.ts';

const limit = 2;
let submitted = 0;
let isInterrupted = false;
let answers: Array<{data: number; resolve: () => void; reject: (error: Error) => void}> = [];
let hasFailed = false;
/** How often no action was left. */
let rests = 0;
type Status = {data: number} | null;

/** What `useFormStatus` of React DOM calls. */
const useFormStatus = (): Status =>
  (
    React as any
  ).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE.H.useHostTransitionStatus();
const Status = React.memo(({name}: {name: string}) =>
  React.createElement('i', {value: `${name} ${useFormStatus()?.data ?? 0}`}),
);
class Boundary extends Component<{children?: any}, {hasError: boolean}> {
  state = {hasError: false};
  static getDerivedStateFromError() {
    return {hasError: true};
  }
  render() {
    return this.state.hasError ? React.createElement('s', null) : this.props.children;
  }
}
const root = createRoot();
flushSync(() =>
  root.render([
    React.createElement(Status, {key: 'o', name: 'outside'}),
    React.createElement(
      Boundary,
      {key: 'b'},
      React.createElement('form', null, React.createElement(Status, {name: 'inside'})),
    ),
  ]),
);

export const submit = () => {
  if (submitted === limit || hasFailed) return;
  submitted++;
  const data = submitted;
  dispatch('discrete', () =>
    Reconciler.startHostTransition(
      host.browser.formFiber as any,
      {data} as any,
      () =>
        new Promise<void>((resolve, reject) => {
          answers.push({data, resolve, reject});
        }),
      null,
    ),
  );
};

/**
 * An answer in the middle of a render of the action's lane shows the bug of
 * repros/bugs/reconciler-async-action-commits-in-two-parts.ts, so it waits for the end of it.
 * An error with a later submission is that of repros/bugs/reconciler-later-action-hides-error.ts.
 *
 * @fair
 */
export const respond = (index: 0 | 1, isError: boolean) => {
  if (isInterrupted || index >= answers.length || (isError && answers[index].data !== submitted))
    return;
  const answer = answers[index];
  answers = answers.filter(other => other !== answer);
  if (isError) hasFailed = true;
  if (answers.length === 0) rests++;
  world.event(() => (isError ? answer.reject(new Error('form')) : answer.resolve()));
};

/** @fair */
export const run = () => {
  world.runTask();
  isInterrupted = false;
};

export const runUntilPaint = (reads: 5 | 7) => {
  if (world.runTask(0, reads)) isInterrupted = !world.idle;
};

const children = () => root.container.children;
const form = () => children()[1];
const shown = () =>
  form().type === 'form' ? Number((form().children[0].value as string).split(' ')[1]) : 0;

/** The status is there as soon as the event ends, with the data of the last submission. */
export const showsTheLastData = () =>
  form().type !== 'form' || answers.length === 0 || shown() === submitted;

export const isPendingNowhereElse = () => children()[0].value === 'outside 0';

/** The form keeps what the user typed until the action is done. */
export const resetsAfterTheAction = () => host.browser.formResets <= rests;

/** The status goes away in the commit that resets the form. */
export const resetsWithTheStatus = () =>
  form().type !== 'form' ||
  submitted === 0 ||
  shown() !== 0 ||
  answers.length > 0 ||
  host.browser.formResets > 0;

/** @alwaysEventually */
export const finishes = () =>
  world.idle && answers.length === 0 && (hasFailed ? form().type === 's' : shown() === 0);

/** @refines ./FormStatus.tla */
export const refinesFormStatus = () => ({
  submitted,
  running: answers.length,
  failed: hasFailed,
  shown: form().type === 'form' ? 'form' : 'error',
  data: shown(),
});
