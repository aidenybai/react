/**
 * `compareDocumentPosition` of a Fragment ref says where a node is, as the method of DOM nodes does.
 * After every other update it returns `DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC` (32) for a sibling
 * that has not moved.
 *
 * `isFiberPreceding` and `isFiberFollowing` look for the fiber of the other node by identity, and
 * the DOM node can point to its alternate. Known: react/react#37610.
 */
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<div id="root"></div>');
Object.assign(globalThis, {window, document: window.document, Node: window.Node});

const React = await import('react');
const {flushSync} = await import('react-dom');
const {createRoot} = await import('react-dom/client');

let fragment: any = null;
const App = ({version}: {version: number}) =>
  React.createElement(
    'div',
    null,
    React.createElement(
      React.Fragment,
      {ref: (ref: any) => (fragment = ref ?? fragment)},
      React.createElement('i', {title: version}),
    ),
    React.createElement('p', {title: version}),
  );
const root = createRoot(document.getElementById('root'));
const positions = [0, 1, 2, 3].map(version => {
  flushSync(() => root.render(React.createElement(App, {version})));
  return fragment.compareDocumentPosition(document.querySelector('p'));
});
console.log('The position of the <p> after the Fragment, in each render:', positions);
process.exit(positions.every(position => position === Node.DOCUMENT_POSITION_FOLLOWING) ? 0 : 1);
