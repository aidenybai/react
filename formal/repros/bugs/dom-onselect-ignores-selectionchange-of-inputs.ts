// https://react.dev/reference/react-dom/components/input says of `onSelect`: "Fires after the
// selection inside the <input> changes." When no key or mouse button does it (a drag of the caret on
// a phone, "Select all" in a menu, a script), React relies on `selectionchange`. Browsers fire that
// event at the <input> or <textarea>, and it bubbles to the document:
// https://w3c.github.io/selection-api/#selectionchange-event. React listens on the document. In
// `dispatchEventForPluginEventSystem` the document isn't the container of the input's root, so React
// drops the event. It only handles one whose target is the document itself.
// Known, but closed as stale: https://github.com/react/react/issues/25643.
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<!DOCTYPE html><body></body>', {pretendToBeVisual: true});
const {document} = window;
Object.assign(globalThis, {window, document});
const {createElement: h} = await import('react');
const {createRoot} = await import('react-dom/client');
const {flushSync} = await import('react-dom');

let calls = 0;
const container = document.body.appendChild(document.createElement('div'));
const root = createRoot(container);
flushSync(() => root.render(h('input', {defaultValue: 'hello', onSelect: () => calls++})));
const input = container.querySelector('input')!;

const select = (start: number, end: number, target: EventTarget) => {
  input.setSelectionRange(start, end);
  target.dispatchEvent(new window.Event('selectionchange', {bubbles: target === input}));
};
input.focus();
select(0, 2, document);
const whenAtDocument = calls;
select(1, 3, input);
const whenAtInput = calls - whenAtDocument;

console.log(
  `onSelect calls: ${whenAtDocument} for an event at the document, ${whenAtInput} at the input`,
);
const isBroken = whenAtDocument === 1 && whenAtInput === 0;
console.log(isBroken ? 'BUG: onSelect missed a change of the selection' : 'ok');
process.exit(isBroken ? 1 : 0);
