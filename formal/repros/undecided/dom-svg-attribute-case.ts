// `referrerPolicy` and `fetchPriority` of an element in an <svg> work when the page comes from the
// server and do nothing when the client renders it. In SVG, `setAttribute` keeps the case, and React
// writes `referrerPolicy`, where browsers look for `referrerpolicy`: in Chromium 159, WebKit 27.2 and
// Firefox 159 `a.referrerPolicy` is then ''. The HTML parser makes the name lowercase, so the element
// from the server is right, and hydration in development tells of a difference between two equal
// values. React has an alias for others, such as `crossOrigin`. Undecided, since the types of React
// have no `referrerPolicy` for SVG and react.dev has no list of what an <a> in an <svg> takes.
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<!DOCTYPE html><body></body>');
const {document} = window;
Object.assign(globalThis, {window, document});
const {createElement: h} = await import('react');
const {createRoot} = await import('react-dom/client');
const {renderToString} = await import('react-dom/server');
const {flushSync} = await import('react-dom');

const element = h('svg', null, h('a', {href: '/', referrerPolicy: 'origin'}));
const server = document.createElement('div');
server.innerHTML = renderToString(element);
const client = document.createElement('div');
flushSync(() => createRoot(client).render(element));
const read = (container: Element) => container.querySelector('a')!.getAttribute('referrerpolicy');

console.log({server: read(server), client: read(client)});
const isBroken = read(server) !== read(client);
console.log(isBroken ? 'DIFFERENT: the client writes a name that browsers ignore' : 'ok');
process.exit(isBroken ? 1 : 0);
