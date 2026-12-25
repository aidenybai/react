// What a <ViewTransition> waits for once the page has changed: "up to 500 ms for new fonts and visible
// images to load so they don't flicker in after the animation starts"
// (https://react.dev/reference/react/ViewTransition). An image below the window, one with
// `loading="lazy"` or `onLoad`, and one that is too large to load in that time hold nothing up. Then
// layout effects run, once. A run has one transition, all orders of what loads, and an urgent update at
// any time. Fonts are as in WebKit: repros/bugs/dom-view-transition-font-not-awaited.ts. For the wait
// before the page changes see repros/undecided/dom-view-transition-waits-for-images-longer.ts.
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: blockingPromises.push(ownerDocument.fonts.ready); => void 0;
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: blockingPromises.push(loadingImage); => void 0;
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: setTimeout(resolve, SUSPENSEY_FONT_AND_IMAGE_TIMEOUT), => {},
import {act, createRoot, h, page, React, window, world} from '../../src/dom-view-transition.ts';

type Image = 'none' | 'seen' | 'below' | 'lazy' | 'heard' | 'large';
type Content = 0 | 1 | 2;

(window as any).innerHeight = 30;

let image: Image = 'none';
let hasFont = false;
let isLoaded = true;
let isFontLoaded = true;
let isUrged = false;
/** What ran, in order: insertion and layout effects, and the callbacks. */
let ran = '';

const props: Record<Exclude<Image, 'none'>, object> = {
  seen: {},
  below: {},
  lazy: {loading: 'lazy'},
  heard: {onLoad: () => {}},
  large: {width: 3000, height: 3000},
};
let setContent: (content: Content) => void = () => {};
const Page = () => {
  React.useInsertionEffect(() => void (ran += 'i'), []);
  React.useLayoutEffect(() => void (ran += 'l'), []);
  return h(
    'main',
    null,
    h('p', {style: hasFont ? {fontFamily: 'new'} : undefined}, 'new'),
    image === 'below' ? [1, 2, 3, 4].map(line => h('p', {key: line}, line)) : null,
    image === 'none' ? null : h('img', {src: 'a', ...props[image]}),
  );
};
const App = () => {
  const [content, set] = React.useState(0) as [Content, (content: Content) => void];
  setContent = set;
  const child = content === 1 ? h(Page) : h('p', null, content);
  return h((React as any).ViewTransition, {onUpdate: () => void (ran += 'u')}, child);
};
const root = createRoot();
act(() => root.render(h(App)));
world.settle();
const hasNew = () => root.container.querySelectorAll('main').length === 1;
let isAsked = false;

export const ask = (what: Image, withFont: boolean) => {
  if (isAsked) return;
  isAsked = true;
  image = what;
  hasFont = withFont;
  isLoaded = what === 'none';
  isFontLoaded = !withFont;
  world.event(() => React.startTransition(() => setContent(1)));
};
/** What it needs can load before the page changes too, since an <img> loads once it is made. */
export const load = () => {
  if (isLoaded || !hasNew()) return;
  isLoaded = true;
  world.event(() => page.load(root.container.querySelectorAll('img')[0]));
};
export const loadFont = () => {
  if (isFontLoaded || !hasNew()) return;
  isFontLoaded = true;
  world.event(page.loadFont);
};
/** While the page is old, or the animation runs, or nothing is to come, no urgent update. */
export const urge = () => {
  if (!isAsked || isUrged || page.shownAt >= 0) return;
  isUrged = true;
  act(() => setContent(2));
  world.settle();
};
/** @fair */
export const work = () => {
  if (world.idle) return;
  if (world.tasks.length > 0) world.settle();
  else world.runMicrotasks();
};
/** @fair */
export const capture = () => {
  if (page.phase !== 'capture' || !world.idle) return;
  world.event(page.capture);
};
/** @fair */
export const passTime = () => {
  if (!world.idle || page.phase === 'capture') return;
  world.runTimer();
};
/** @fair */
export const finish = () => {
  if (page.phase !== 'animate' || !world.idle) return;
  world.event(page.finish);
  world.settle();
};

const waited = () => (page.shownAt < 0 ? 0 : page.shownAt - page.changedAt);
export const waitsAtMost = () => waited() <= 500;
/** The effects and the callback come in this order, and layout effects not before the animation. */
export const runsOnce = () =>
  isUrged
    ? /^(il)?$|^i$/.test(ran)
    : ran === (['', 'i', 'il', 'ilu'].find(all => all === ran) ?? '-');
export const laysOutLate = () => page.phase !== 'update' || isUrged || ran === 'i';
export const leavesNoNames = () => page.phase !== 'none' || page.getNames().length === 0;
/** @alwaysEventually */
export const settles = () =>
  page.phase === 'none' && world.idle && (!isAsked || root.container.textContent !== '0');

const getPhase = () => {
  if (isUrged) return 'over';
  if (page.phase === 'update') return 'changed';
  if (page.phase === 'animate') return 'animates';
  if (page.shownAt >= 0) return 'over';
  return isAsked ? 'asked' : 'old';
};
/** @refines ./ViewTransitionWait.tla */
export const refinesViewTransitionWait = () => ({
  phase: getPhase(),
  pending: new Set(
    isUrged
      ? []
      : [
          ...(isFontLoaded ? [] : ['font']),
          ...(isLoaded ? [] : [image === 'seen' ? 'image' : 'other']),
        ],
  ),
  late: waited() === 500,
});
