// A root in an element of another root. A click in the inner one reaches the handlers of the outer
// root too, but a change doesn't: `onChange` is called in the inner root only. ChangeEventPlugin asks
// the value tracker of the node whether something has changed, and the inner root, which gets the
// event first, has updated it by then. Undecided: no docs or tests promise that events of a nested
// root reach the outer one, though `onClick`, `onInput` and native listeners do.
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<!DOCTYPE html><body><div></div></body>');
const {document} = window;
Object.assign(globalThis, {window, document});
const React = (await import('react')).default;
const {createRoot} = await import('react-dom/client');
const {flushSync} = await import('react-dom');

const calls: Array<string> = [];
const listen = (root: string) => ({
  onClick: () => calls.push(`${root} click`),
  onChange: () => calls.push(`${root} change`),
});
const outer = createRoot(document.querySelector('div')!);
flushSync(() => outer.render(React.createElement('section', listen('outer'))));
const inner = createRoot(document.querySelector('section')!);
flushSync(() => inner.render(React.createElement('input', {type: 'checkbox', ...listen('inner')})));
document.querySelector('input')!.click();

console.log(calls);
const isSkipped = calls.includes('outer click') && !calls.includes('outer change');
console.log(isSkipped ? 'onChange of the outer root is not called' : 'ok');
process.exit(isSkipped ? 1 : 0);
