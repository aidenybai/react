// A SuspenseList shows its rows in order. A row that is a SuspenseList itself has to wait too, as
// it does in the browser, and as "displays all "together" in nested SuspenseLists" in
// ReactDOMFizzSuspenseList-test.js expects of the server. But the server only holds back a boundary by
// the list that is next to it: here the nested list shows while the row before it still waits.
// `renderSuspenseListRows` starts its first row with nothing to wait for.
// SuspenseList is experimental. `react@experimental` exports this type as `unstable_SuspenseList`.
import {createElement as h, Suspense, use} from 'react';
import {renderToPipeableStream} from 'react-dom/server';
import {Writable} from 'node:stream';

const SuspenseList: any = Symbol.for('react.suspense_list');
const never = new Promise<string>(() => {});
const First = () => h('p', null, use(never));

let isWrong = false;
for (const [outer, inner] of [
  ['forwards', 'independent'],
  ['forwards', 'forwards'],
  ['forwards', 'together'],
  ['together', 'forwards'],
  ['together', 'together'],
]) {
  const tail = (order: string) => (order === 'forwards' ? 'visible' : undefined);
  const row = (key: string, child: any) => h(Suspense, {key, fallback: `wait for ${key}`}, child);
  const nested = h(SuspenseList, {key: 'nested', revealOrder: inner, tail: tail(inner)}, [
    row('second', h('p', null, 'second')),
    row('third', h('p', null, 'third')),
  ]);
  let html = '';
  const destination = new Writable({
    write(chunk, _encoding, done) {
      html += chunk;
      done();
    },
  });
  const {pipe} = renderToPipeableStream(
    h(
      'main',
      null,
      h(SuspenseList, {revealOrder: outer, tail: tail(outer)}, [row('first', h(First)), nested]),
    ),
    {
      onShellReady: () => void pipe(destination),
    },
  );
  await new Promise(resolve => setTimeout(resolve, 30));
  // What is ready early may come in a hidden element.
  const isShown = html.replace(/<div hidden[^]*/, '').includes('<p>second</p>');
  if (isShown) isWrong = true;
  console.log(`${inner} in ${outer}: the nested list ${isShown ? 'shows too early' : 'waits'}`);
}
process.exit(isWrong ? 1 : 0);
