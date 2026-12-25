// `compareDocumentPosition` of a Fragment ref returns "a bitmask of position flags" like the method of
// nodes (https://react.dev/reference/react/Fragment), so a node that is in no document is
// DOCUMENT_POSITION_DISCONNECTED. In WebKit 27.2 that flag was missing in 15 of 100 calls. For such a
// node the DOM standard asks a browser for FOLLOWING or PRECEDING too, and WebKit takes it from the
// addresses in memory. When the first child says "following" and the last one "preceding", React takes
// the node as one between them, before it looks at the flag. Chromium 159 and Firefox 159 say the same
// for both children. No issue was found.
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<!DOCTYPE html><body></body>');
const {document} = window;
Object.assign(globalThis, {window, document, Node: window.Node});
const {createElement: h, createRef, Fragment} = await import('react');
const {flushSync} = await import('react-dom');
const {createRoot} = await import('react-dom/client');

const ref = createRef();
const root = createRoot(document.body.appendChild(document.createElement('div')));
flushSync(() => root.render(h(Fragment, {ref}, h('b'), h('i'))));
const detached = document.createElement('p');
const [first, last] = [document.querySelector('b'), document.querySelector('i')];

// "Whether to return DOCUMENT_POSITION_PRECEDING or DOCUMENT_POSITION_FOLLOWING is typically
// implemented via pointer comparison"
// (https://dom.spec.whatwg.org/#dom-node-comparedocumentposition). Here the new node is in the middle.
const addresses = [first, detached, last];
const {compareDocumentPosition} = window.Node.prototype;
const {DOCUMENT_POSITION_DISCONNECTED: DISCONNECTED} = window.Node;
window.Node.prototype.compareDocumentPosition = function (this: any, other: any) {
  const result = compareDocumentPosition.call(this, other);
  if ((result & DISCONNECTED) === 0) return result;
  return DISCONNECTED | 32 | (addresses.indexOf(other) < addresses.indexOf(this) ? 2 : 4);
};

const [ofFirst, ofLast] = [first, last].map((node: any) => node.compareDocumentPosition(detached));
const ofFragment = ref.current.compareDocumentPosition(detached);
console.log({ofFirst, ofLast, ofFragment});
const isBroken = (ofFragment & DISCONNECTED) === 0;
console.log(isBroken ? 'BUG: the fragment says that a detached node is connected' : 'ok');
process.exit(isBroken ? 1 : 0);
