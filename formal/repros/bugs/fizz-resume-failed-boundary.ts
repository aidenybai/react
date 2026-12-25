// A boundary fails in `prerender` while a boundary inside of it still waits. The prelude shows the
// fallback of the outer one, and leaves the inner one out: the client renders both. But
// `postponed` still asks for the inner one, and `resume` sends its content with `$RS("S:1","P:1")`,
// whose placeholder was never sent. The script throws "Cannot read properties of null (reading
// 'parentNode')" in the page. `postponed` is "a JSON-serializable, opaque object" to go on with what is
// left, and here nothing in the page is left to resume.
// https://github.com/react/react/issues/35056 has the same message for another cause.
import {createElement as h, Suspense, use} from 'react';
import {resume} from 'react-dom/server.edge';
import {prerender} from 'react-dom/static';
import {JSDOM, VirtualConsole} from 'jsdom';

const deferred = () => {
  let resolve = (_: string) => {};
  let reject = (_: Error) => {};
  const promise = new Promise<string>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  promise.catch(() => {});
  return {promise, resolve, reject};
};
const pause = (time = 20) => new Promise(resolve => setTimeout(resolve, time));
const read = async (stream: ReadableStream): Promise<string> => {
  let html = '';
  for await (const chunk of stream as any) html += Buffer.from(chunk).toString();
  return html;
};

const bad = deferred();
const slow = deferred();
const Wait = ({on}: any) => use(on.promise);
const page = h(
  'main',
  null,
  h(
    Suspense,
    {fallback: 'outer wait'},
    h(Suspense, {fallback: 'inner wait'}, h('p', null, h(Wait, {on: slow}))),
    h('i', null, h(Wait, {on: bad})),
  ),
);
const controller = new AbortController();
const first = prerender(page, {signal: controller.signal, onError: () => {}});
await pause();
bad.reject(new Error('no data'));
await pause();
controller.abort(new Error('stop'));
const {prelude, postponed} = await first;
let html = await read(prelude);
if (postponed !== null) {
  slow.resolve('slow');
  html += await read(await resume(page, JSON.parse(JSON.stringify(postponed))));
}

const errors: Array<string> = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', (error: Error) => errors.push(error.message));
new JSDOM(html, {runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole});
await pause(100);
console.log(errors.length === 0 ? 'No script throws.' : errors[0]);
process.exit(errors.length === 0 ? 0 : 1);
