// A browser uses one connection for requests with CORS without credentials (fonts, `fetch` of
// another site) and another one for the rest, so `ReactDOM.preconnect(href)` and
// `ReactDOM.preconnect(href, {crossOrigin: 'anonymous'})` are two hints. React makes a <link> for each
// (ReactDOMFloat-test.js, "creates a preconnect resource when called"), but only in that order. When
// the one with `crossOrigin` is there first, the client drops the other one: `preconnectAs` looks for
// `link[rel="preconnect"][href="..."]`, and the <link> with `crossorigin` matches too. The server
// makes both in each order. No issue was found for it.
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<!DOCTYPE html><body></body>');
const {document} = window;
Object.assign(globalThis, {window, document});
const ReactDOM = (await import('react-dom')).default;
// The client brings what the functions of react-dom do.
await import('react-dom/client');

const count = (href: string) => document.querySelectorAll(`link[href="${href}"]`).length;
ReactDOM.preconnect('https://a.example');
ReactDOM.preconnect('https://a.example', {crossOrigin: 'anonymous'});
ReactDOM.preconnect('https://b.example', {crossOrigin: 'anonymous'});
ReactDOM.preconnect('https://b.example');
const plainFirst = count('https://a.example');
const corsFirst = count('https://b.example');

console.log({plainFirst, corsFirst});
const isBroken = plainFirst === 2 && corsFirst === 1;
console.log(isBroken ? 'BUG: preconnect does nothing after one with crossOrigin' : 'ok');
process.exit(isBroken ? 1 : 0);
