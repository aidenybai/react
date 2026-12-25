// "React waits up to 500 ms for new fonts the content introduces so the text doesn't flash with a
// fallback font" (https://react.dev/reference/react/Suspense#waiting-for-a-font-to-load). In Chromium 159
// and Firefox 159 it doesn't wait, and the animation begins with the fallback font. In WebKit 27.2 it
// does. After the mutation `forceLayout` reads `document.documentElement.clientHeight`, "to trigger font
// loading", and then React waits if `document.fonts.status` is "loading". For the root element that
// height is the one of the window, so Chromium and Firefox give it without a layout, and the font only
// begins to load after React has looked. With a read of `getBoundingClientRect` the status is "loading"
// at once in all three. The script for streamed boundaries reads the same height for the same reason. No
// issue was found.
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<!DOCTYPE html><body></body>', {pretendToBeVisual: true});
const {document} = window;
Object.assign(globalThis, {window, document, Node: window.Node});
Object.assign(globalThis, {
  CSS: {escape: (text: string) => text},
  getComputedStyle: window.getComputedStyle,
});
// jsdom has no layout. As in Chromium and Firefox, all reads that need one start the font, and
// `clientHeight` of the root element isn't one of them.
let status = 'loaded';
const layOut = () => {
  if (document.querySelector('[style*="font-family"]') !== null) status = 'loading';
  return 20;
};
const rect = {x: 0, y: 0, top: 0, bottom: 20, left: 0, right: 100, width: 100, height: 20};
const {prototype} = window.Element;
prototype.getBoundingClientRect = () => ({...rect, height: layOut()} as any);
prototype.getClientRects = () => [{...rect, height: layOut()}] as any;
prototype.getAnimations = () => [];
prototype.animate = () => ({cancel() {}} as any);
for (const name of ['clientHeight', 'clientWidth', 'scrollHeight', 'scrollWidth', 'scrollTop'])
  Object.defineProperty(prototype, name, {
    get(this: any) {
      return this === document.documentElement && name.startsWith('client') ? 768 : layOut();
    },
  });
for (const name of ['offsetHeight', 'offsetWidth', 'offsetTop'])
  Object.defineProperty(window.HTMLElement.prototype, name, {get: layOut});

let isAwaited = false;
Object.assign(document, {
  // This font never comes, so React should go on after 500 ms.
  fonts: {
    get status() {
      return status;
    },
    ready: new Promise(() => {}),
  },
  startViewTransition({update}: {update: () => unknown}) {
    const wait = update();
    isAwaited = wait !== undefined;
    layOut();
    const ready = Promise.resolve(wait);
    return {ready, finished: ready, skipTransition() {}};
  },
});
const {createElement: h, startTransition, ViewTransition} = await import('react');
const {flushSync} = await import('react-dom');
const {createRoot} = await import('react-dom/client');

const root = createRoot(document.body.appendChild(document.createElement('div')));
const getPage = (text: string, style?: object) => h(ViewTransition, null, h('p', {style}, text));
flushSync(() => root.render(getPage('old')));
startTransition(() => root.render(getPage('new', {fontFamily: 'fresh'})));
await new Promise(resolve => setTimeout(resolve, 200));
console.log({status, isAwaited});
const isBroken = status === 'loading' && !isAwaited;
console.log(isBroken ? 'BUG: the view transition does not wait for the font' : 'ok');
process.exit(isBroken ? 1 : 0);
