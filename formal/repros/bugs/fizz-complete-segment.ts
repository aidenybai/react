// The document of a stream has to be the one of a render in which nothing suspended, in whatever
// order the data comes. Here the fallback of a large boundary suspends, the content is shown
// first, and then the segment of the fallback comes: its `$RS` looks for a placeholder that left
// the document with the fallback, and throws a TypeError in the browser of the visitor.
// Known: https://github.com/react/react/issues/35056 and the open pull request 35057.
import {createElement as h, Suspense, use} from 'react';
import {renderToPipeableStream} from 'react-dom/server';
import {JSDOM, VirtualConsole} from 'jsdom';
import {PassThrough} from 'node:stream';

const deferred = () => {
  let resolve = (_: string) => {};
  const promise = new Promise<string>(done => {
    resolve = done;
  });
  return {promise, resolve};
};
const pause = () => new Promise(resolve => setTimeout(resolve, 20));

const fallback = deferred();
const content = deferred();
const Wait = ({on}: {on: Promise<string>}) => h('p', null, use(on));

const App = () =>
  h(
    Suspense,
    {fallback: 'outer'},
    h(
      Suspense,
      {fallback: h('div', null, h(Wait, {on: fallback.promise}))},
      h(Wait, {on: content.promise}),
    ),
  );

// A browser that gets the document as it is written.
const errors: Array<string> = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', (error: any) => {
  errors.push(String(error.cause ?? error.detail ?? error.message));
});
const {window} = new JSDOM('', {
  runScripts: 'dangerously',
  pretendToBeVisual: true,
  virtualConsole,
});
const sink = new PassThrough();
sink.on('data', chunk => window.document.write(String(chunk)));
const ended = new Promise(resolve => sink.on('end', resolve));

const {pipe} = renderToPipeableStream(h('main', null, h(App)), {
  onShellReady() {
    pipe(sink);
  },
});
await pause();
// Content above 500 bytes doesn't end the work on its fallback.
content.resolve('x'.repeat(600));
// Wait until it is shown, which is at most 300 ms after the first paint.
await new Promise(resolve => setTimeout(resolve, 600));
fallback.resolve('wait');
await ended;
await pause();

console.log(errors.length === 0 ? 'no error in the browser' : errors);
process.exit(errors.length === 0 ? 0 : 1);
