// `resume` goes on with a prerender that was aborted, and "will [...] stream in the rest" (react.dev). For
// a SuspenseList with `revealOrder="forwards"` or `"backwards"` whose rows are all ready when it starts,
// the stream sends one row, or none, and never ends: a row that waits for the one before it is never
// let go. With `"independent"` or `"together"` it ends.
// SuspenseList is experimental. `react@experimental` exports this type as `unstable_SuspenseList`.
import {createElement as h, Suspense, use} from 'react';
import {resume} from 'react-dom/server.edge';
import {prerender} from 'react-dom/static';

const SuspenseList: any = Symbol.for('react.suspense_list');
const pause = (time: number) => new Promise<null>(resolve => setTimeout(() => resolve(null), time));
const read = async (stream: ReadableStream): Promise<string> => {
  let html = '';
  for await (const chunk of stream as any) html += Buffer.from(chunk).toString();
  return html;
};

let isStuck = false;
for (const revealOrder of ['independent', 'together', 'forwards', 'backwards']) {
  let resolve = (_: string) => {};
  const data = new Promise<string>(yes => {
    resolve = yes;
  });
  const Row = () => h('p', null, use(data));
  const page = h(
    'main',
    null,
    h(
      SuspenseList,
      {revealOrder, tail: revealOrder.endsWith('wards') ? 'visible' : undefined},
      ['a', 'b'].map(key => h(Suspense, {key, fallback: 'wait'}, h(Row))),
    ),
  );
  const controller = new AbortController();
  const first = prerender(page, {signal: controller.signal, onError: () => {}});
  await pause(20);
  controller.abort(new Error('stop'));
  const {prelude, postponed} = await first;
  await read(prelude);
  resolve('ready');
  const stream = await resume(page, JSON.parse(JSON.stringify(postponed)));
  const rest = await Promise.race([read(stream), pause(500)]);
  if (rest === null) isStuck = true;
  console.log(`${revealOrder}: ${rest === null ? 'still open' : 'ended'}`);
}
process.exit(isStuck ? 1 : 0);
