// In development React warns about an element that the HTML parser would move or drop, since a page
// from the server then doesn't hydrate: "In HTML, <tbody> cannot be a child of <div>. This will cause
// a hydration error." For <caption>, <col> and <colgroup> outside of a <table>, which the parser
// drops, there is no warning any more. In `isTagValidWithParent` (validateDOMNesting.js) the three had
// one result with <tbody>, <td>, <tr> and others: "we allow it only if we don't know what the parent
// is, as all other cases are invalid". https://github.com/react/react/pull/34804 added
// `case 'input': return parentTag !== 'select'` in the middle of that list, below them, so they now
// have the rule for <input>. Its description is about <select> only. No issue was found for it.
import {JSDOM, VirtualConsole} from 'jsdom';

process.env.NODE_ENV = 'development';
const {window} = new JSDOM('<!DOCTYPE html><body></body>', {virtualConsole: new VirtualConsole()});
const {document} = window;
Object.assign(globalThis, {window, document});
const {createElement: h} = await import('react');
const {createRoot} = await import('react-dom/client');
const {flushSync} = await import('react-dom');

const warnings: Array<string> = [];
console.error = (format: unknown, ...values: Array<unknown>) => {
  warnings.push(String(format).replace(/%s/g, () => String(values.shift())));
};
let isBroken = false;
for (const type of ['tbody', 'caption', 'col', 'colgroup']) {
  warnings.length = 0;
  flushSync(() => createRoot(document.createElement('div')).render(h('section', null, h(type))));
  const parsed = document.createElement('div');
  parsed.innerHTML = `<section><${type}></section>`;
  const isDropped = parsed.innerHTML === '<section></section>';
  const isWarned = warnings.some(text => text.includes(`<${type}> cannot be a child of <section>`));
  console.log({type, isDropped, isWarned});
  if (isDropped && !isWarned) isBroken = true;
}
console.log(isBroken ? 'BUG: no warning for elements that the parser drops' : 'ok');
process.exit(isBroken ? 1 : 0);
