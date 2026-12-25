// In development React warns about an element that the HTML parser would move: "In HTML, <ul> cannot be
// a descendant of <p>. This will cause a hydration error." The parser also ends a <p> before <li>,
// <dd>, <dt> and <search> (https://html.spec.whatwg.org/#parsing-main-inbody, "If the stack of open
// elements has a p element in button scope, then close a p element"), and Chromium 159, WebKit 27.2 and
// Firefox 159 do. For these React has no warning, though "we outlaw only tag combos where the parsing
// rules cause implicit opens or closes to be added" (validateDOMNesting.js). So the page doesn't
// hydrate, and the error doesn't tell that the nesting is why. `findInvalidAncestorForTag` looks for a
// <p> for <ul>, <menu> and the like, but for <li>, <dd> and <dt> only for another item, and it
// doesn't know <search>. No issue, test or comment was found that allows these.
import {JSDOM, VirtualConsole} from 'jsdom';

process.env.NODE_ENV = 'development';
const {window} = new JSDOM('<!DOCTYPE html><body></body>', {virtualConsole: new VirtualConsole()});
const {document} = window;
Object.assign(globalThis, {window, document});
const {createElement: h} = await import('react');
const {hydrateRoot} = await import('react-dom/client');
const {renderToString} = await import('react-dom/server');

const warnings: Array<string> = [];
console.error = (format: unknown, ...values: Array<unknown>) => {
  warnings.push(String(format).replace(/%s/g, () => String(values.shift())));
};
const wait = () => new Promise(resolve => setTimeout(resolve, 50));
let isBroken = false;
for (const type of ['ul', 'li', 'dd', 'dt', 'search']) {
  const element = h('p', null, h(type, null, 'a'));
  const container = document.body.appendChild(document.createElement('div'));
  container.innerHTML = renderToString(element);
  warnings.length = 0;
  const errors: Array<unknown> = [];
  hydrateRoot(container, element, {onRecoverableError: (error: unknown) => errors.push(error)});
  await wait();
  const isWarned = warnings.some(text => text.includes(`<${type}> cannot be a`));
  console.log({type, failedToHydrate: errors.length > 0, isWarned});
  if (errors.length > 0 && !isWarned) isBroken = true;
}
console.log(isBroken ? 'BUG: no warning for elements that the parser moves' : 'ok');
process.exit(isBroken ? 1 : 0);
