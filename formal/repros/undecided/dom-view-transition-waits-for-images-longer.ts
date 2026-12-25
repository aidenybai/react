// `<ViewTransition>` "waits up to 500 ms for new fonts and visible images to load"
// (https://react.dev/reference/react/ViewTransition). An image below the window that doesn't load holds
// the update up for 800 ms. For one in the window the animation begins after 1,300 ms, which are 800 ms
// before the page changes and 500 ms after. Chromium 159, WebKit 27.2 and Firefox 159 gave these times.
// Undecided, since the 800 ms are a constant with a name in React (`SUSPENSEY_IMAGE_TIMEOUT`), before
// the commit React can't know where an image will be, and what is wrong may be the documentation.
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<!DOCTYPE html><body></body>', {pretendToBeVisual: true});
const {document} = window;
Object.assign(globalThis, {window, document, Node: window.Node});
Object.assign(globalThis, {
  CSS: {escape: (text: string) => text},
  getComputedStyle: window.getComputedStyle,
});
// jsdom has no layout, images or view transitions. `top` is where the image is in a window of 768 pixels.
let top = 0;
const getRect = () => ({
  x: 0,
  y: top,
  top,
  bottom: top + 20,
  left: 0,
  right: 20,
  width: 20,
  height: 20,
});
const {prototype} = window.Element;
prototype.getBoundingClientRect = getRect as any;
prototype.getClientRects = () => [getRect()] as any;
prototype.getAnimations = () => [];
prototype.animate = () => ({cancel() {}} as any);
window.HTMLImageElement.prototype.decode = () => new Promise(() => {});
Object.defineProperty(window.HTMLImageElement.prototype, 'complete', {get: () => false});
Object.assign(document, {
  fonts: {status: 'loaded'},
  startViewTransition({update}: {update: () => unknown}) {
    const ready = Promise.resolve(update());
    return {ready, finished: ready, skipTransition() {}};
  },
});
const {createElement: h, startTransition, useLayoutEffect, ViewTransition} = await import('react');
const {flushSync} = await import('react-dom');
const {createRoot} = await import('react-dom/client');

let isLong = false;
for (const place of ['in the window', 'below it']) {
  top = place === 'below it' ? 5000 : 0;
  const start = performance.now();
  const milliseconds = await new Promise<number>(resolve => {
    const Page = () => {
      useLayoutEffect(() => resolve(Math.round(performance.now() - start)));
      return h('img', {src: 'https://example.com/a.png'});
    };
    const root = createRoot(document.body.appendChild(document.createElement('div')));
    flushSync(() => root.render(h(ViewTransition, null, h('p'))));
    startTransition(() => root.render(h(ViewTransition, null, h(Page))));
  });
  // The next one begins when this transition is over.
  await new Promise(resolve => setTimeout(resolve, 100));
  console.log({place, milliseconds});
  if (milliseconds > 700) isLong = true;
}
console.log(isLong ? 'React waits longer than the docs say' : 'ok');
process.exit(isLong ? 1 : 0);
