// "If either the mounted or unmounted side of a pair is outside the viewport, then no pair is formed.
// [...] Instead it's treated as a regular enter/exit by itself."
// (https://react.dev/reference/react/ViewTransition). When the side that goes is in the viewport and the
// one that comes isn't, React calls `onShare` and gives the class of `share`, not `onExit` and `exit`.
// Undecided, since a comment in `commitExitViewTransitions` knows of it: "If the other side ends up
// outside the viewport, we'll still run this. Therefore it's possible for onShare to be called with only
// an old snapshot."
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<!DOCTYPE html><body></body>', {pretendToBeVisual: true});
const {document} = window;
Object.assign(globalThis, {window, document, Node: window.Node});
Object.assign(globalThis, {
  CSS: {escape: (text: string) => text},
  getComputedStyle: window.getComputedStyle,
});
// jsdom has no layout and no view transitions. `top` is where an element is in a window of 768 pixels.
window.Element.prototype.getBoundingClientRect = function (this: any) {
  const top = Number(this.title || 0);
  return {x: 0, y: top, top, bottom: top + 20, left: 0, right: 100, width: 100, height: 20} as any;
};
window.Element.prototype.getClientRects = function (this: any) {
  return [this.getBoundingClientRect()] as any;
};
window.Element.prototype.getAnimations = () => [];
window.Element.prototype.animate = () => ({cancel() {}} as any);
const classes: Array<string> = [];
const readClass = () => {
  const node: any = document.querySelector('p');
  classes.push(node.style.viewTransitionClass ?? node.style['view-transition-class'] ?? '');
};
Object.assign(document, {
  fonts: {status: 'loaded'},
  startViewTransition({update}: {update: () => void}) {
    const ready = Promise.resolve().then(() => {
      readClass();
      update();
    });
    return {ready, finished: ready, skipTransition() {}};
  },
});
const {createElement: h, startTransition, ViewTransition} = await import('react');
const {flushSync} = await import('react-dom');
const {createRoot} = await import('react-dom/client');

const calls: Array<string> = [];
const getPage = (key: string, top: string) =>
  h(
    ViewTransition,
    {
      key,
      name: 'hero',
      share: 'share',
      exit: 'exit',
      onShare: () => void calls.push('onShare'),
      onExit: () => void calls.push('onExit'),
    },
    h('p', {title: top}),
  );
const root = createRoot(document.body.appendChild(document.createElement('div')));
flushSync(() => root.render(getPage('a', '0')));
startTransition(() => root.render(getPage('b', '2000')));
await new Promise(resolve => setTimeout(resolve, 200));
console.log({calls, classes});
const isShared = calls.includes('onShare');
console.log(isShared ? 'a pair with one side outside the viewport is shared' : 'ok');
process.exit(isShared ? 1 : 0);
