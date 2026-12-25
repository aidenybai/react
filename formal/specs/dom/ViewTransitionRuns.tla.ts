// Four transitions of the content of a <ViewTransition> in a row or over each other: twice as many as
// ViewTransition has, which has all moments of React's work, while here React finishes after each event.
// "If there are multiple updates happening while the first one is running, those will all be batched
// into one" (https://react.dev/reference/react/ViewTransition).
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: viewTransitionName == null || typeof viewTransitionName === 'boolean' => false
import {act, createRoot, h, page, React, show, world} from '../../src/dom-view-transition.ts';

type Content = 0 | 1 | 2;
const limit = 4;
let asked = 0;
let latest: Content = 0;
let rendered: Content = 0;
let target: Content = 0;
let started = 0;
let told = 0;
let called = 0;
/** Calls that were not one callback, or its end, in a step. */
let extra = 0;
const tell = (kind: number) => () => {
  if (told !== 0 || called !== 0) extra++;
  told = called = kind;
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
act(() => root.render(h(App)));
world.settle();
const step = (run: () => void) => {
  told = 0;
  world.event(run);
  if (page.phase !== 'capture') target = 0;
  else if (page.started !== started) target = rendered;
  started = page.started;
};
const getShown = () => Number(root.container.textContent);

export const ask = (content: Content) => {
  if (asked === limit || content === latest || !world.idle) return;
  asked++;
  latest = content;
  step(() => React.startTransition(() => setContent(content)));
};
/** @fair */
export const capture = () => {
  if (page.phase === 'capture' && world.idle) step(page.capture);
};
/** @fair */
export const finish = () => {
  if (page.phase === 'animate' && world.idle) step(page.finish);
};
/** @fair */
export const work = () => {
  if (!world.idle) step(world.settle);
};

export const callsOne = () => extra === 0;
export const namesAreUnique = () => page.duplicates.length === 0;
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
