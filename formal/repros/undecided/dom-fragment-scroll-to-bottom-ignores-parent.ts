// "When the Fragment has no children, `scrollIntoView` scrolls the nearest sibling or parent into view
// as a fallback" (https://react.dev/reference/react/Fragment). Without siblings it scrolls the parent
// for `scrollIntoView()` and `scrollIntoView(true)`, and nothing for `scrollIntoView(false)`. It
// happens in Chromium 159, WebKit 27.2 and Firefox 159. Undecided, since
// https://github.com/react/react/pull/37171 took a warning away that this call had, with the words
// "This isn't actionable and should noop". That warning was about a Fragment without a parent, though.
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<!DOCTYPE html><body></body>');
const {document} = window;
Object.assign(globalThis, {window, document, Node: window.Node});
const {createElement: h, createRef, Fragment} = await import('react');
const {flushSync} = await import('react-dom');
const {createRoot} = await import('react-dom/client');

const scrolled: Array<string> = [];
window.Element.prototype.scrollIntoView = function (this: any) {
  scrolled.push(this.id);
};
const ref = createRef();
const root = createRoot(document.body.appendChild(document.createElement('div')));
flushSync(() => root.render(h('div', {id: 'parent'}, h(Fragment, {ref}))));
const results = [undefined, true, false].map(alignToTop => {
  scrolled.length = 0;
  ref.current.scrollIntoView(alignToTop);
  return {alignToTop, scrolled: scrolled.join()};
});
console.log(results);
const isDifferent = results.some(result => result.scrolled !== 'parent');
console.log(isDifferent ? 'scrollIntoView(false) scrolls nothing' : 'ok');
process.exit(isDifferent ? 1 : 0);
