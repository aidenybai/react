// The warning about a failed hydration has a diff, where `+` is what the client has and `-` what the
// server had. When an attribute differs, a text in the same element is marked with `+` too, as if the
// server had none, though it is the same on both sides. "The client has children but it's not
// considered a difference from the server" says the branch of `describeElementDiff` that would write it
// without a mark, but `serverChildren == null` before it is true for `undefined` as well, which is what
// `children` is when only attributes differ. An element in place of the text has no mark. It happens in
// Chromium 159, WebKit 27.2 and Firefox 159. No issue or test with it was found.
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<!DOCTYPE html><body></body>');
const {document} = window;
Object.assign(globalThis, {window, document, Node: window.Node});
const {createElement: h} = await import('react');
const {hydrateRoot} = await import('react-dom/client');

let told = '';
console.error = (text: unknown, ...values: Array<unknown>) => {
  told = String(text).replace(/%s/g, () => String(values.shift()));
};
const container = document.body.appendChild(document.createElement('div'));
container.innerHTML = '<p title="server">same</p>';
hydrateRoot(container, h('p', {title: 'client'}, 'same'));
await new Promise(resolve => setTimeout(resolve, 100));
const lines = told.split('\n').filter(line => /^[+-] /.test(line));
console.log(lines.join('\n'));
const isBroken = lines.some(line => line.includes('same'));
console.log(isBroken ? 'BUG: the text is marked as a difference' : 'ok');
process.exit(isBroken ? 1 : 0);
