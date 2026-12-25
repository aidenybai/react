// "Backpressure" only makes a stream wait: once the destination drains, the rest should come. In a
// SuspenseList with `revealOrder="together"`, a row whose content is written to a full destination
// is taken off the queue before the row is let go, so the list never shows and the response never ends.
// `flushPartialBoundary` returns early when the destination is full, and
// `flushCompletedQueues` then drops the boundary.
// SuspenseList is experimental. `react@experimental` exports this type as `unstable_SuspenseList`.
import {createElement as h, Suspense, use} from 'react';
import {renderToPipeableStream} from 'react-dom/server';
import {Writable} from 'node:stream';

const SuspenseList: any = Symbol.for('react.suspense_list');
const run = async (isSlow: boolean): Promise<boolean> => {
  const data = new Promise<string>(resolve => setTimeout(() => resolve('x'.repeat(5000)), 20));
  const Row = () => h('p', null, use(data));
  let isEnded = false;
  const destination = new Writable({
    highWaterMark: isSlow ? 1 : 1e6,
    write: (_chunk, _encoding, done) => void setTimeout(done, 1),
  });
  destination.on('finish', () => {
    isEnded = true;
  });
  const {pipe} = renderToPipeableStream(
    h(
      'main',
      null,
      h(SuspenseList, {revealOrder: 'together'}, h(Suspense, {fallback: 'wait'}, h(Row))),
    ),
    {onShellReady: () => void pipe(destination)},
  );
  await new Promise(resolve => setTimeout(resolve, 500));
  return isEnded;
};

const isFastRight = await run(false);
const isSlowRight = await run(true);
console.log(`a fast reader: ${isFastRight ? 'ended' : 'still open'}`);
console.log(`a slow reader: ${isSlowRight ? 'ended' : 'still open'}`);
process.exit(isFastRight && isSlowRight ? 0 : 1);
