// In production the `view-transition-name` of a <ViewTransition> that enters inside of a <Suspense> or
// a visible <Activity> stays on the page when the animation is over. React puts the name there for the
// time of the animation: "This was a new mount. This means we could've triggered an enter animation on
// the content. Restore the view transitions" (`commitPassiveMountOnFiber`), as it does in a <div>.
// When nothing in the boundary around it had an effect so far, its passive effects count as not
// connected, and React goes through it with `reconnectPassiveEffects`, which restores no names. The
// next transition of any other part of the page then has the name in the picture before and not in the
// one after, so the element fades out though nothing about it changed. Development marks each boundary
// as one with effects, so there the name goes. It happens in Chromium 159, WebKit 27.2 and Firefox 159.
// No issue was found: https://github.com/react/react/issues/38452 is about other styles that stay.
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
const {createRoot} = await import('react-dom/client');

const wait = () => new Promise(resolve => setTimeout(resolve, 100));
let isBroken = false;
for (const [name, type] of [
  ['div', 'div'],
  ['Suspense', Suspense],
  ['Activity', Activity],
]) {
  const container = document.body.appendChild(document.createElement('div'));
  const root = createRoot(container);
  let entered = 0;
  const onEnter = () => {
    entered++;
  };
  const card = h(ViewTransition, {name: 'card', onEnter}, h('p', null, 'card'));
  root.render(h(type, null, null));
  await wait();
  startTransition(() => root.render(h(type, null, card)));
  await wait();
  // jsdom doesn't know this property, so it is one of the object only.
  const left = (container.querySelector('p')!.style as any).viewTransitionName;
  console.log({inside: name, entered, left});
  if (entered === 1 && left !== '') isBroken = true;
  root.unmount();
}
console.log(isBroken ? 'BUG: the name stays after the animation' : 'ok');
process.exit(isBroken ? 1 : 0);
