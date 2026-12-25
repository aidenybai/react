// `share="none"` on a <ViewTransition> means "disable animations for this type"
// (https://react.dev/reference/react/ViewTransition). When one with a name goes and another with that
// name comes, the one that goes doesn't animate, and the one that comes animates as an "enter", with
// `onEnter`. So the new element fades in while the old one isn't there from the start. Either nothing
// should animate, or, if they are no pair then, both should: an exit and an enter.
// `commitExitViewTransitions` finds the pair and stops at 'none', but it doesn't tell the other side,
// which `commitEnterViewTransitions` then takes for one without a pair. It happens in Chromium 159,
// WebKit 27.2 and Firefox 159. No issue, test or comment about it was found.
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<!DOCTYPE html><body></body>', {pretendToBeVisual: true});
const {document} = window;
Object.assign(globalThis, {window, document, Node: window.Node});
Object.assign(globalThis, {
  CSS: {escape: (text: string) => text},
  getComputedStyle: window.getComputedStyle,
});
// jsdom has no layout and no view transitions.
window.Element.prototype.getBoundingClientRect = () => {
  return {x: 0, y: 0, top: 0, bottom: 20, left: 0, right: 100, width: 100, height: 20} as any;
};
window.Element.prototype.getClientRects = function (this: any) {
  return [this.getBoundingClientRect()] as any;
};
window.Element.prototype.getAnimations = () => [];
window.Element.prototype.animate = () => ({cancel() {}} as any);
Object.assign(document, {
  fonts: {status: 'loaded'},
  startViewTransition({update}: {update: () => void}) {
    const ready = Promise.resolve().then(update);
    return {ready, finished: ready, skipTransition() {}};
  },
});
const {createElement: h, startTransition, ViewTransition} = await import('react');
const {flushSync} = await import('react-dom');
const {createRoot} = await import('react-dom/client');

const calls: Array<string> = [];
const getPage = (key: string) =>
  h(
    ViewTransition,
    {
      key,
      name: 'hero',
      share: 'none',
      onShare: () => void calls.push('onShare'),
      onExit: () => void calls.push('onExit'),
      onEnter: () => void calls.push('onEnter'),
    },
    h('p', null, key),
  );
const root = createRoot(document.body.appendChild(document.createElement('div')));
flushSync(() => root.render(getPage('a')));
startTransition(() => root.render(getPage('b')));
await new Promise(resolve => setTimeout(resolve, 200));
console.log({calls});
const isHalf = calls.includes('onEnter') !== calls.includes('onExit');
console.log(isHalf ? 'BUG: only one side of the pair animates' : 'ok');
process.exit(isHalf ? 1 : 0);
