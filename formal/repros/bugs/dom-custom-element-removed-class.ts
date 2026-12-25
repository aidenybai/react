// `className`, `id`, `title` and `lang` of a custom element that a render removes stay as the text
// "undefined". https://react.dev/reference/react-dom/components says that custom elements take
// `class`, `id` and the other attributes, and the DOM should show the props of the last render, as it
// does for a <div>. `setValueForPropertyOnCustomComponent` assigns `undefined` to every property that
// the node has. For properties of the element's own class that is intended, their setters can have a
// default (DOMPropertyOperations-test.js, "custom elements should remove by setting undefined to
// restore defaults"), but the setters of HTMLElement make a text of it. So `.undefined` matches in
// CSS, and `document.getElementById('undefined')` finds the node.
// No issue was found for it; https://github.com/react/react/issues/11347 has the design.
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<!DOCTYPE html><body></body>');
const {document} = window;
Object.assign(globalThis, {window, document});
const {createElement: h} = await import('react');
const {createRoot} = await import('react-dom/client');
const {flushSync} = await import('react-dom');

const container = document.body.appendChild(document.createElement('div'));
const root = createRoot(container);
const render = (type: string, props: object) => {
  flushSync(() => root.render(h(type, props)));
  return container.innerHTML;
};
const props = {className: 'red', id: 'one', title: 'tip', lang: 'en'};
render('my-element', props);
const after = render('my-element', {});
render('div', props);
const div = render('div', {});

console.log({after, div});
const isBroken = after.includes('undefined');
console.log(isBroken ? 'BUG: removed props became the text "undefined"' : 'ok');
process.exit(isBroken ? 1 : 0);
