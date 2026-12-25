// The content of a <ViewTransition> changes in up to two transitions and an urgent update at any time,
// on the browser of host/ViewTransition.js. React has one animation at a time and leaves no names.
// @heap 8000
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: if (activeViewTransition == null) { => if (true) {
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: viewTransitionName == null || typeof viewTransitionName === 'boolean' => false
import {
  act,
  createRoot,
  forget,
  h,
  page,
  React,
  show,
  world,
} from '../../src/dom-view-transition.ts';

type Content = 0 | 1 | 2;

/** How many transitions, urgent updates and skipped animations a run has. */
const limits = {asked: 2, urged: 1, skipped: 1};
const counts = {asked: 0, urged: 0, skipped: 0};
/** The callback in the last step: 1 to 3, or 4 for the end of one. */
let told = 0;
let called = 0;
let latest: Content = 0;
/** What React rendered last, and what it had rendered when it asked for the transition. */
let rendered: Content = 0;
let target: Content = 0;
/** Calls that were not one callback, or its end, in a step. */
let extra = 0;
/** The calls when the browser gives up before the animation. */
let isSkipped = false;
let skipped = '';

const tell = (kind: number) => () => {
  if (isSkipped) {
    skipped += kind;
    return () => {
      skipped += 4;
    };
  }
  if (told !== 0 || called !== 0) extra++;
  told = kind;
  called = kind;
  return () => {
    if (told !== 0 || called !== kind) extra++;
    told = 4;
    called = 0;
  };
};
const callbacks = {onEnter: tell(1), onExit: tell(2), onUpdate: tell(3), onShare: tell(5)};
let setContent: (content: Content) => void = () => {};
const App = () => {
  const [content, set] = React.useState(0) as [Content, (content: Content) => void];
  setContent = set;
  rendered = content;
  if (content === 0) return null;
  return h((React as any).ViewTransition, {name: 'box', ...callbacks}, h('p', null, content));
};
const root = createRoot();
const render = () => root.render(h(App));
act(render);
world.settle();
const noteTarget = () => {
  if (page.phase !== 'capture') target = 0;
  else if (page.started !== started) target = rendered;
  started = page.started;
};
let started = 0;
const getShown = () => Number(root.container.textContent);

const isQuiet = () => page.phase === 'none' && world.idle;
let isRested = true;
/** Comes between two events, so that what came before leaves few states: see `forget`. */
export const rest = () => {
  if (isRested || !isQuiet()) return;
  isRested = true;
  told = 0;
  skipped = '';
  forget(render);
};
const start = () => {
  isRested = false;
  told = 0;
  skipped = '';
};

export const ask = (content: Content) => {
  if (counts.asked === limits.asked || content === latest || (isQuiet() && !isRested)) return;
  start();
  counts.asked++;
  latest = content;
  world.event(() => React.startTransition(() => setContent(content)));
  noteTarget();
};

export const urge = (content: Content) => {
  if (counts.urged === limits.urged || (isQuiet() && !isRested)) return;
  counts.urged++;
  start();
  latest = content;
  act(() => setContent(content));
  noteTarget();
};

/** @fair */
export const capture = () => {
  if (page.phase !== 'capture') return;
  told = 0;
  world.event(page.capture);
  world.settle();
  noteTarget();
};

/** @fair */
export const finish = () => {
  if (page.phase !== 'animate') return;
  told = 0;
  world.event(page.finish);
  world.settle();
  noteTarget();
};

export const skip = () => {
  if (counts.skipped === limits.skipped || page.phase === 'none') return;
  counts.skipped++;
  told = 0;
  isSkipped = page.phase === 'capture';
  skipped = '';
  world.event(page.skip);
  world.settle();
  isSkipped = false;
  noteTarget();
};

/** @fair */
export const work = () => {
  told = 0;
  // Jobs of native promises run after an action, and can leave microtasks for the next one.
  if (world.tasks.length > 0) world.settle();
  else world.runMicrotasks();
  noteTarget();
};

export const callsOne = () => extra === 0;
/** Without an animation React calls onExit even so, and the end of it, but neither of the others. */
export const endsSkipped = () => skipped === '' || skipped === '24';
export const namesAreUnique = () => page.duplicates.length === 0;
/** At rest the page is as if there had been no animation. */
export const leavesNothing = () =>
  page.phase !== 'none' ||
  (page.getNames().length === 0 &&
    show(root.container) ===
      (getShown() === 0 ? '<div></div>' : `<div><p>${getShown()}</p></div>`));

/** @alwaysEventually */
export const settles = () => world.idle && page.phase === 'none' && getShown() === latest;

/** @refines ./ViewTransition.tla */
export const refinesViewTransition = () => ({
  shown: getShown(),
  latest,
  target,
  phase: ['none', 'capture', 'animate'].indexOf(page.phase),
  called,
  told,
});
