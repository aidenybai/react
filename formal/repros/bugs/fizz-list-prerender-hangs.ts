// `prerender` "returns a Promise [that] will resolve" once all data is there, or once its signal
// aborts (react.dev, prerender). With a SuspenseList whose first row has more than 500 bytes, it never
// does, though nothing suspends, and its signal can't stop it either: the second row waits until
// the first one is written, and a prerender writes nothing before it is done.
// SuspenseList is experimental. `react@experimental` exports this type as `unstable_SuspenseList`.
import {createElement as h, Suspense} from 'react';
import {prerender} from 'react-dom/static';

const SuspenseList: any = Symbol.for('react.suspense_list');
const row = (key: string, text: string) => h(Suspense, {key, fallback: 'wait'}, h('p', null, text));

let isStuck = false;
for (const revealOrder of ['independent', 'forwards', 'backwards', 'together']) {
  const list = [row('a', 'x'.repeat(600)), row('b', 'small')];
  const element = h(
    SuspenseList,
    {revealOrder, tail: revealOrder.endsWith('wards') ? 'visible' : undefined},
    list,
  );
  const controller = new AbortController();
  setTimeout(() => controller.abort(new Error('stop')), 100);
  const result = await Promise.race([
    prerender(h('main', null, element), {signal: controller.signal, onError: () => {}}),
    new Promise<null>(resolve => setTimeout(() => resolve(null), 500)),
  ]);
  if (result === null) isStuck = true;
  console.log(`${revealOrder}: ${result === null ? 'still waits' : 'done'}`);
}
process.exit(isStuck ? 1 : 0);
