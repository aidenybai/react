// https://react.dev/reference/react-dom/components/form says: "After the action function succeeds,
// all uncontrolled field elements in the form are reset." So controlled ones keep their value, as
// controlled text inputs do. But React calls `form.reset()`, and it keeps neither the `selected`
// attribute of an <option> nor the `checked` attribute in step with the state. The select and the
// checkbox go back to their first value, while the state still has the new one.
// Known: https://github.com/react/react/issues/30580 and https://github.com/react/react/issues/31695.
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<!DOCTYPE html><body></body>');
const {document} = window;
Object.assign(globalThis, {window, document, FormData: window.FormData});
const {createElement: h, useState} = await import('react');
const {createRoot} = await import('react-dom/client');
const {flushSync} = await import('react-dom');

let setText = (_: string) => {};
let setCity = (_: string) => {};
let setAgreed = (_: boolean) => {};
let state = {};
const App = () => {
  const [text, updateText] = useState('');
  const [city, updateCity] = useState('Oslo');
  const [agreed, updateAgreed] = useState(false);
  [setText, setCity, setAgreed] = [updateText, updateCity, updateAgreed];
  state = {text, city, agreed};
  return h(
    'form',
    {action: () => {}},
    h('input', {value: text, onChange() {}}),
    h('select', {value: city, onChange() {}}, h('option', null, 'Oslo'), h('option', null, 'Rome')),
    h('input', {type: 'checkbox', checked: agreed, onChange() {}}),
  );
};
const container = document.body.appendChild(document.createElement('div'));
const root = createRoot(container);
flushSync(() => root.render(h(App)));
flushSync(() => {
  setText('hi');
  setCity('Rome');
  setAgreed(true);
});
const form = container.querySelector('form')!;
form.requestSubmit();
await new Promise(resolve => setTimeout(resolve, 100));

const [text, checkbox] = form.querySelectorAll('input');
const shown = {
  text: text.value,
  city: form.querySelector('select')!.value,
  agreed: checkbox.checked,
};
console.log('state', state, 'shown', shown);
const isBroken = JSON.stringify(shown) !== JSON.stringify(state);
console.log(isBroken ? 'BUG: the action reset controlled fields' : 'ok');
process.exit(isBroken ? 1 : 0);
