// A SuspenseList with `revealOrder="together"` shows its rows at once, when all are ready. In a prelude
// one row shows while the other one still has its fallback, and it stays so until a request
// resumes. `renderToPipeableStream` shows two fallbacks then, and so does `prerender` for a row that
// "forwards" holds back: https://github.com/react/react/pull/33329 says of the boundaries that a list blocks
// that "they're not emitted in the prerender". `finishedTask` postpones the ones of the next row, but not
// the ones that `together` keeps in the row itself.
// SuspenseList is experimental. `react@experimental` exports this type as `unstable_SuspenseList`.
import {createElement as h, Suspense, use} from 'react';
import {renderToPipeableStream} from 'react-dom/server';
import {prerender} from 'react-dom/static';
import {Writable} from 'node:stream';

const SuspenseList: any = Symbol.for('react.suspense_list');
const pause = () => new Promise(resolve => setTimeout(resolve, 30));
const never = new Promise<string>(() => {});
const Late = () => h('p', null, use(never));

const page = h(
  'main',
  null,
  h(SuspenseList, {revealOrder: 'together'}, [
    h(Suspense, {key: 'first', fallback: 'wait'}, h('p', null, 'first')),
    h(Suspense, {key: 'second', fallback: 'wait'}, h(Late)),
  ]),
);

const controller = new AbortController();
const result = prerender(page, {signal: controller.signal, onError: () => {}});
await pause();
controller.abort(new Error('stop'));
let prelude = '';
for await (const chunk of (await result).prelude as any) prelude += Buffer.from(chunk).toString();

let stream = '';
const destination = new Writable({
  write(chunk, _encoding, done) {
    stream += chunk;
    done();
  },
});
const {pipe, abort} = renderToPipeableStream(page, {
  onShellReady: () => void pipe(destination),
  onError: () => {},
});
await pause();
// What is ready early may come in a hidden element.
const showsFirst = (html: string) => html.replace(/<div hidden[^]*/, '').includes('<p>first</p>');
const [isStreamWrong, isPreludeWrong] = [stream, prelude].map(showsFirst);
console.log(`a stream: ${isStreamWrong ? 'the first row shows alone' : 'both rows wait'}`);
console.log(`a prelude: ${isPreludeWrong ? 'the first row shows alone' : 'both rows wait'}`);
abort();
process.exit(isStreamWrong || isPreludeWrong ? 1 : 0);
