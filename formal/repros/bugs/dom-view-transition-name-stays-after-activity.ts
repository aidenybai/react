// When an <Activity> in a <ViewTransition> hides its content and what is next to it goes, the
// `view-transition-name` stays on the hidden content. When it is shown again without a transition it
// still has the name, so it is a group of its own in every later view transition of the page.
// `restoreUpdateViewTransition` should take the names away that `commitBeforeUpdateViewTransition` put
// there, but `restoreViewTransitionOnHostInstances` skips what is hidden after the commit. With the
// <Activity> alone in the boundary, or with something that stays next to it, the name goes. It happens
// in Chromium 159, WebKit 27.2 and Firefox 159. No issue was found: https://github.com/react/react/pull/38821 is about boundaries inside of
// a hidden <Activity>.
import {JSDOM} from 'jsdom';

process.env.NODE_ENV = 'production';
const {window} = new JSDOM('<!DOCTYPE html><body></body>');
const {document} = window;
// The parts of a browser that jsdom doesn't have, as in ReactDOMViewTransition-test.js.
const rect = {x: 0, y: 0, top: 0, left: 0, right: 9, bottom: 9, width: 9, height: 9};
Object.assign(window.Element.prototype, {
  getBoundingClientRect: () => rect,
  getClientRects: () => [rect],
  getAnimations: () => [],
  animate: () => ({cancel() {}, finished: Promise.resolve()}),
});
Object.assign(document, {
  fonts: {status: 'loaded', ready: Promise.resolve()},
  startViewTransition: ({update}: {update: () => void}) => {
    update();
    return {ready: Promise.resolve(), finished: Promise.resolve(), skipTransition() {}};
  },
});
Object.assign(globalThis, {
  window,
  document,
  CSS: {escape: (text: string) => text},
  getComputedStyle: window.getComputedStyle,
});
const {
  createElement: h,
  startTransition,
  Activity,
  Suspense,
  ViewTransition,
} = await import('react');
const {flushSync} = await import('react-dom');
const {createRoot} = await import('react-dom/client');

const wait = () => new Promise(resolve => setTimeout(resolve, 100));
let isBroken = false;
for (const isAlone of [true, false]) {
  const container = document.body.appendChild(document.createElement('div'));
  const root = createRoot(container);
  const App = ({isOpen}: {isOpen: boolean}) =>
    h(
      ViewTransition,
      {name: 'card'},
      h(Activity, {mode: isOpen ? 'visible' : 'hidden'}, h('p', null, 'details')),
      isOpen && !isAlone ? h('b', null, 'close') : null,
    );
  flushSync(() => root.render(h(App, {isOpen: true})));
  await wait();
  startTransition(() => root.render(h(App, {isOpen: false})));
  await wait();
  flushSync(() => root.render(h(App, {isOpen: true})));
  await wait();
  const {style} = container.querySelector('p')!;
  // jsdom doesn't know this property, so it is one of the object only.
  const left = (style as any).viewTransitionName ?? '';
  console.log({isAlone, display: style.display, left});
  if (left !== '') isBroken = true;
  root.unmount();
}
console.log(isBroken ? 'BUG: the name stays after the animation' : 'ok');
process.exit(isBroken ? 1 : 0);
