// A photo opens: the small one gives its name away and a large one enters with it. At each time only
// one <ViewTransition> has the name, as react.dev asks for. When both are in one page this animates.
// But when the small one is in a <ViewTransition> whose content changes too, React leaves the old name
// on the small one, so two elements have it, and the browser doesn't animate at all. It happens in
// Chromium 159, WebKit 27.2 ("Multiple elements found with view-transition-name: photo") and Firefox
// 159. `measureViewTransitionHostInstancesRecursive` gives the new name only to a boundary that
// changed. One that didn't is to lose its name when nothing around it animates, and keeps the old name,
// not the new one, when something does. No issue was found.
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
const getNames = (): Array<string> =>
  Array.from(document.querySelectorAll('*'))
    .map((node: any) => node.style.viewTransitionName ?? '')
    .filter(name => name !== '' && name !== 'none');
let names: Array<string> = [];
Object.assign(document, {
  fonts: {status: 'loaded', ready: Promise.resolve()},
  startViewTransition: ({update}: {update: () => void}) => {
    update();
    // The browser takes its picture of the new page here, and gives up if a name is there twice.
    names = getNames();
    return {ready: Promise.resolve(), finished: Promise.resolve(), skipTransition() {}};
  },
});
Object.assign(globalThis, {
  window,
  document,
  CSS: {escape: (text: string) => text},
  getComputedStyle: window.getComputedStyle,
});
const {createElement: h, startTransition, ViewTransition} = await import('react');
const {createRoot} = await import('react-dom/client');

const wait = () => new Promise(resolve => setTimeout(resolve, 100));
let isBroken = false;
for (const Page of ['section', ViewTransition]) {
  const App = ({isOpen}: {isOpen: boolean}) => [
    h(
      Page,
      {key: 'page'},
      h(
        'div',
        null,
        h(ViewTransition, {name: isOpen ? undefined : 'photo'}, h('p', null, 'small')),
        h('b', null, isOpen ? 'open' : 'closed'),
      ),
    ),
    isOpen ? h(ViewTransition, {key: 'large', name: 'photo'}, h('h1', null, 'large')) : null,
  ];
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  root.render(h(App, {isOpen: false}));
  await wait();
  startTransition(() => root.render(h(App, {isOpen: true})));
  await wait();
  const count = names.filter(name => name === 'photo').length;
  console.log({page: Page === 'section' ? 'an element' : 'a <ViewTransition>', count});
  if (count > 1) isBroken = true;
  root.unmount();
}
console.log(isBroken ? 'BUG: two elements have one name' : 'ok');
process.exit(isBroken ? 1 : 0);
