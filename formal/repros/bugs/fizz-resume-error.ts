// "If an error happens inside the Suspense boundary, React will emit the closest fallback into the HTML"
// (react.dev, renderToReadableStream). When `resumeAndPrerender` goes on with a boundary of which
// a part is ready and another part fails, the prelude breaks with "Aborted, errored or already flushed
// boundaries should not be flushed again. This is a bug in React.", and the HTML ends in the middle.
// `resume` does it too, when the error comes before the first read.
// https://github.com/react/react/issues/38322 has this message for a slow reader. Nothing is slow
// here: a prerender is never read before it ends. The change of the open pull request 38325 repairs
// this too.
import {createElement as h, Suspense, use} from 'react';
import {resume} from 'react-dom/server.edge';
import {prerender, resumeAndPrerender} from 'react-dom/static';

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
const pause = () => new Promise(resolve => setTimeout(resolve, 20));
const read = async (stream: ReadableStream): Promise<string> => {
  let html = '';
  for await (const chunk of stream as any) html += Buffer.from(chunk).toString();
  return html;
};

let isBroken = false;
for (const name of ['resumeAndPrerender', 'resume']) {
  const outer = deferred();
  const inner = deferred();
  const Wait = ({on, children}: any) => [use(on.promise), children];
  const page = h(
    'main',
    null,
    h(Suspense, {fallback: 'wait'}, h(Wait, {on: outer}, h('p', null, h(Wait, {on: inner})))),
  );
  const controller = new AbortController();
  const first = prerender(page, {signal: controller.signal, onError: () => {}});
  await pause();
  controller.abort(new Error('stop'));
  const {prelude, postponed} = await first;
  await read(prelude);

  outer.resolve('ready');
  const state = JSON.parse(JSON.stringify(postponed));
  const options = {onError: () => {}};
  const second: Promise<any> =
    name === 'resume' ? resume(page, state, options) : resumeAndPrerender(page, state, options);
  await pause();
  inner.reject(new Error('no data'));
  await pause();
  const result = await second;
  await read(result.prelude ?? result).then(
    () => console.log(`${name}: the stream ends`),
    error => {
      isBroken = true;
      console.log(`${name}: ${error.message}`);
    },
  );
}
process.exit(isBroken ? 1 : 0);
