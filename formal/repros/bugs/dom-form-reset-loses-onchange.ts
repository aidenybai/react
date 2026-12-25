// https://react.dev/reference/react-dom/components/input says of `onChange`: "Fires immediately when
// the input's value is changed by the user (for example, it fires on every keystroke)." After a form is
// reset, also by React itself when an action succeeds, it doesn't fire if the user makes the same
// change again. `inputValueTracking` remembers the value from before the reset, as a reset changes
// the control without its setters, and takes the edit for one that it has reported.
// Known: https://github.com/react/react/issues/19078, for a reset by a script.
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<!DOCTYPE html><body></body>');
const {document} = window;
Object.assign(globalThis, {window, document, FormData: window.FormData});
const {createElement: h} = await import('react');
const {createRoot} = await import('react-dom/client');
const {flushSync} = await import('react-dom');

const calls: Array<string> = [];
const onChange = (event: any) => calls.push(event.target.type);
const container = document.body.appendChild(document.createElement('div'));
const root = createRoot(container);
flushSync(() =>
  root.render(
    h(
      'form',
      {action: () => {}},
      h('input', {type: 'checkbox', onChange}),
      h('input', {type: 'text', onChange}),
    ),
  ),
);
const form = container.querySelector('form')!;
const [checkbox, text] = form.querySelectorAll('input');
const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!;
const edit = () => {
  checkbox.click();
  // What a paste does: it doesn't call the setter that React puts on the node.
  setValue.call(text, 'hi');
  text.dispatchEvent(new window.InputEvent('input', {bubbles: true}));
};
edit();
form.requestSubmit();
await new Promise(resolve => setTimeout(resolve, 100));
const isReset = !checkbox.checked && text.value === '';
const before = calls.length;
edit();

console.log({
  isReset,
  before,
  after: calls.length - before,
  checked: checkbox.checked,
  text: text.value,
});
const isBroken = isReset && before === 2 && calls.length - before < 2;
console.log(isBroken ? 'BUG: onChange was not called for a change after the reset' : 'ok');
process.exit(isBroken ? 1 : 0);
