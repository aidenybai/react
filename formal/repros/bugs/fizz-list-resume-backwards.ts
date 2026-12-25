// `revealOrder="backwards"` shows the first child, which is at the bottom, and then the ones above it.
// `renderToPipeableStream` keeps to that. A request that goes on from a prerender goes the other way: the
// row at the top shows while the one at the bottom still waits. In `renderSuspenseListRows` the replay
// counts the rows from the end for "backwards", where the first render only does
// so for "unstable_legacy-backwards".
// SuspenseList is experimental. `react@experimental` exports this type as `unstable_SuspenseList`.
import {createElement as h, Suspense, use} from 'react';
import {renderToReadableStream, resume} from 'react-dom/server.edge';
import {prerender} from 'react-dom/static';

const SuspenseList: any = Symbol.for('react.suspense_list');
const pause = () => new Promise(resolve => setTimeout(resolve, 30));

/** Renders a list whose bottom row never gets its data, and says whether the top row shows. */
const showsTop = async (isResumed: boolean): Promise<boolean> => {
  let resolve = (_: string) => {};
  const data = {
    bottom: new Promise<string>(() => {}),
    top: new Promise<string>(yes => {
      resolve = yes;
    }),
  };
  const Row = ({name}: {name: 'bottom' | 'top'}) => h('p', null, use(data[name]));
  const row = (name: 'bottom' | 'top') =>
    h(Suspense, {key: name, fallback: `wait for ${name}`}, h(Row, {name}));
  const page = h(
    'main',
    null,
    h(SuspenseList, {revealOrder: 'backwards', tail: 'visible'}, [row('bottom'), row('top')]),
  );
  const controller = new AbortController();
  let stream: ReadableStream;
  if (isResumed) {
    const first = prerender(page, {signal: controller.signal, onError: () => {}});
    await pause();
    controller.abort(new Error('stop'));
    const {postponed} = await first;
    stream = await resume(page, JSON.parse(JSON.stringify(postponed)));
  } else stream = await renderToReadableStream(page);

  let html = '';
  const reader = stream.getReader();
  void (async () => {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) return;
      html += Buffer.from(value).toString();
    }
  })();
  await pause();
  resolve('top');
  await pause();
  // The instruction that puts the content of a boundary in its place.
  return /\$RC\("/.test(html);
};

const isRenderWrong = await showsTop(false);
const isResumeWrong = await showsTop(true);
console.log(`a render: the top row ${isRenderWrong ? 'shows too early' : 'waits'}`);
console.log(`a resumed render: the top row ${isResumeWrong ? 'shows too early' : 'waits'}`);
process.exit(isRenderWrong || isResumeWrong ? 1 : 0);
