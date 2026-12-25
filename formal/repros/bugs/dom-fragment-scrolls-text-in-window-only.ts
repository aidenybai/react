// `scrollIntoView` of a Fragment ref "scrolls to align the first child with the top of the scrollable
// ancestor" (https://react.dev/reference/react/Fragment). When the child is a text in an element with
// `overflow: auto`, the element doesn't scroll and the text stays out of view. With a <span> around the
// text it works. `scrollTextNodeIntoView` only calls `window.scrollTo`, with the place of the text in
// the window. It happens in Chromium 159, WebKit 27.2 and Firefox 159. No issue was found.
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<!DOCTYPE html><body></body>');
const {document} = window;
Object.assign(globalThis, {window, document, Node: window.Node});
// jsdom has no layout. The box shows 100 pixels, and the child is at 1000 in it.
let boxScroll = 0;
const getRect = () => ({
  top: 1000 - boxScroll,
  bottom: 1020 - boxScroll,
  left: 0,
  right: 50,
  width: 50,
  height: 20,
});
window.Range.prototype.getBoundingClientRect = getRect;
window.Element.prototype.scrollIntoView = () => {
  boxScroll = 1000;
};
// The page is not longer than the window, so the window can't scroll.
window.scrollTo = () => {};

const {createElement: h, createRef, Fragment} = await import('react');
const {flushSync} = await import('react-dom');
const {createRoot} = await import('react-dom/client');

let isBroken = false;
for (const child of ['text', h('span', null, 'text')]) {
  boxScroll = 0;
  const ref = createRef();
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  flushSync(() =>
    root.render(
      h(
        'div',
        {style: {height: 100, overflow: 'auto'}},
        h('p', {style: {height: 1000}}),
        h(Fragment, {ref}, child),
      ),
    ),
  );
  ref.current.scrollIntoView();
  const {top} = getRect();
  console.log({child: typeof child === 'string' ? 'a text' : 'a <span>', top});
  if (top !== 0) isBroken = true;
}
console.log(isBroken ? 'BUG: the text is not in view' : 'ok');
process.exit(isBroken ? 1 : 0);
