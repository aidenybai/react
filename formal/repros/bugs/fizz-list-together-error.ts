// "If an error happens inside the Suspense boundary, React will emit the closest fallback into the HTML",
// and the stream goes on (react.dev, renderToPipeableStream). In a SuspenseList with
// `revealOrder="together"` and one row, whose data fails, the response never ends and `onAllReady`
// never runs. `prerender` never resolves either. With "forwards" and "independent" both do.
// ReactDOMFizzSuspenseList-test.js has "can error a pending SuspenseList" for "forwards" only.
// SuspenseList is experimental. `react@experimental` exports this type as `unstable_SuspenseList`.
import {createElement as h, Suspense, use} from 'react';
import {renderToPipeableStream} from 'react-dom/server';
import {prerender} from 'react-dom/static';
import {Writable} from 'node:stream';

const SuspenseList: any = Symbol.for('react.suspense_list');
const pause = (time: number) => new Promise<null>(resolve => setTimeout(() => resolve(null), time));

const page = (revealOrder: string) => {
  const data = new Promise<string>((_, reject) =>
    setTimeout(() => reject(new Error('no data')), 20),
  );
  const Row = () => h('p', null, use(data));
  const tail = revealOrder === 'forwards' ? 'visible' : undefined;
  return h(
    'main',
    null,
    h(SuspenseList, {revealOrder, tail}, [h(Suspense, {key: 'row', fallback: 'wait'}, h(Row))]),
  );
};

let isStuck = false;
for (const revealOrder of ['independent', 'forwards', 'together']) {
  let isEnded = false;
  const destination = new Writable({write: (_chunk, _encoding, done) => done()});
  destination.on('finish', () => {
    isEnded = true;
  });
  const {pipe} = renderToPipeableStream(page(revealOrder), {
    onShellReady: () => void pipe(destination),
    onError: () => {},
  });
  const result = await Promise.race([
    prerender(page(revealOrder), {onError: () => {}}),
    pause(300),
  ]);
  await pause(100);
  if (!isEnded || result === null) isStuck = true;
  console.log(
    `${revealOrder}: the stream ${isEnded ? 'ended' : 'is still open'}, ` +
      `prerender ${result === null ? 'still waits' : 'is done'}`,
  );
}
process.exit(isStuck ? 1 : 0);
