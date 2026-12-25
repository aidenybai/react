/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * A `SuspenseList` with `tail="hidden"` catches a new row that suspends without
 * a boundary of its own, and shows the rows before it. If the same update
 * removes another row, the removed row stays on the screen for good.
 *
 * `unwindUnitOfWork` clears `deletions` of the parent of what suspended. A
 * Suspense boundary reconciles its children again after that, but a list that
 * catches goes straight to the complete phase, so nothing deletes the row.
 *
 * Undecided because `SuspenseList` is only in the experimental channel, as
 * `unstable_SuspenseList`. The canary has its code, so this makes the element by
 * its symbol.
 */
import {createElement as h, use} from 'react';
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<div id="root"></div>');
Object.assign(globalThis, {window, document: window.document});
const {createRoot} = await import('react-dom/client');

const SuspenseList = Symbol.for('react.suspense_list') as any;
const sleep = (milliseconds: number) => new Promise(resolve => setTimeout(resolve, milliseconds));
let load = (_text: string) => {};
const data = new Promise<string>(resolve => (load = resolve));

const Row = ({text}: {text: string | Promise<string>}) =>
  h('p', null, typeof text === 'string' ? text : use(text));
const list = (rows: Record<string, string | Promise<string>>) =>
  h(
    SuspenseList,
    {revealOrder: 'forwards', tail: 'hidden'},
    Object.entries(rows).map(([key, text]) => h(Row, {key, text})),
  );

const container = document.getElementById('root')!;
const root = createRoot(container);
root.render(list({a: 'a', b: 'b'}));
await sleep(50);
root.render(list({a: 'a', c: data}));
await sleep(50);
load('c');
await sleep(500);
console.log(`Shows ${container.textContent}. The rows are a and c.`);
process.exit(container.textContent === 'ac' ? 0 : 1);
