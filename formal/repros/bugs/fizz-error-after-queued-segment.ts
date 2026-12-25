// "If an error happens inside the Suspense boundary, React will emit the closest fallback into the
// HTML" and "the server will continue streaming" (react.dev, renderToPipeableStream). If a part of
// the content already waits for a slow reader when the error comes, then the stream breaks with
// "Aborted, errored or already flushed boundaries should not be flushed again. This is a bug in
// React." and the document ends in the middle.
// Known: https://github.com/react/react/issues/38322.
import {createElement as h, Suspense, use} from 'react';
import {renderToPipeableStream} from 'react-dom/server';
import {Writable} from 'node:stream';

const deferred = () => {
  let resolve = (_: string) => {};
  let reject = (_: Error) => {};
  const promise = new Promise<string>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return {promise, resolve, reject};
};
const pause = () => new Promise(resolve => setTimeout(resolve, 20));

const bad = deferred();
const good = deferred();
const slow = deferred();
const Wait = ({on}: {on: Promise<string>}) => h('p', null, use(on));
// Waits for `good` with the first part of the boundary, and then on its own for `bad`.
const Panel = () => {
  use(good.promise);
  return h('div', null, h(Wait, {on: bad.promise}));
};

// A reader that is busy with the first write until `goOn` runs.
let html = '';
let isBusy = false;
let goOn = () => {};
const sink = new Writable({
  highWaterMark: 1,
  write(chunk, _encoding, done) {
    html += chunk;
    if (isBusy) done();
    else goOn = done;
    isBusy = true;
  },
});

const errors: Array<string> = [];
const {pipe} = renderToPipeableStream(
  h(
    'main',
    null,
    h(Suspense, {fallback: 'first'}, h(Wait, {on: slow.promise})),
    h(Suspense, {fallback: 'second'}, h('div', null, h(Wait, {on: good.promise}), h(Panel))),
  ),
  {
    onShellReady() {
      pipe(sink);
    },
    onError(error: unknown) {
      errors.push((error as Error).message);
    },
  },
);
await pause();
slow.resolve('x'.repeat(20000));
good.resolve('good');
await pause();
bad.reject(new Error('bad'));
await pause();
goOn();
await pause();
await pause();

console.log({errors, end: html.slice(-60)});
process.exit(errors.join() === 'bad' ? 0 : 1);
