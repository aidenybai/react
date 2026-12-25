// In development React tells of "tag combos where the parsing rules cause implicit opens or closes to be
// added" (validateDOMNesting.js), so that a failed hydration has a reason. The parser closes an <option>
// at an <option>, <optgroup> or <hr> in it, an <optgroup> at an <optgroup>, and a <select> at a <select>
// or <input> anywhere in it. React 19.2.9 tells of all of these. Then
// https://github.com/facebook/react/pull/34804 took the rules for <select> and <option> away, since the
// new parser keeps other elements in them, and left one for an <input> right in a <select>. For the rest
// hydration now fails without a reason. It happens in Chromium 159, WebKit 27.2 and Firefox 159. No
// issue was found.
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<!DOCTYPE html><body></body>');
const {document} = window;
Object.assign(globalThis, {window, document, Node: window.Node});
const {createElement: h} = await import('react');
const {hydrateRoot} = await import('react-dom/client');
const {renderToString} = await import('react-dom/server');

const told: Array<string> = [];
console.error = (text: unknown, ...values: Array<unknown>) => {
  told.push(String(text).replace(/%s/g, () => String(values.shift())));
};
let isBroken = false;
for (const [parent, child] of [
  ['p', 'p'],
  ['option', 'option'],
  ['option', 'optgroup'],
  ['select', 'select'],
]) {
  const element = h('div', null, h(parent, null, h(child)));
  const container = document.body.appendChild(document.createElement('div'));
  container.innerHTML = renderToString(element);
  told.length = 0;
  let failed = false;
  hydrateRoot(container, element, {
    onRecoverableError() {
      failed = true;
    },
  });
  await new Promise(resolve => setTimeout(resolve, 100));
  const hasReason = told.some(text => text.startsWith('In HTML, '));
  console.log({parent, child, hydrationFailed: failed, hasReason});
  if (failed && !hasReason) isBroken = true;
}
console.log(isBroken ? 'BUG: hydration fails without the warning about nesting' : 'ok');
process.exit(isBroken ? 1 : 0);
