/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * React waits for the data of a component that suspends: it renders again when
 * a promise settles (https://react.dev/reference/react/use). Here two
 * components without a Suspense boundary wait for data, and `useDeferredValue`
 * got a new value in the same update. Together with a transition, React renders
 * the app again and again, in one task after another, until the data arrives.
 *
 * The render of the urgent lanes defers the value and suspends, so it spawns a
 * deferred lane. The render of that lane suspends too, and React then renders
 * the urgent lanes again, which spawns the next deferred lane. Loops of the same
 * kind were fixed in https://github.com/react/react/pull/37739 and
 * https://github.com/react/react/pull/38132.
 */
import {createElement as h, startTransition, use, useDeferredValue, useState} from 'react';
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<div id="root"></div>');
Object.assign(globalThis, {window, document: window.document});
const {createRoot} = await import('react-dom/client');

const sleep = (milliseconds: number) => new Promise(resolve => setTimeout(resolve, milliseconds));
const never = new Promise<string>(() => {});
const ready = Promise.resolve('ready');
let renders = 0;
let setQuery = (_query: number) => {};
let setPage = (_page: number) => {};

const Results = ({query}: {query: number}) => {
  return use(query === 0 ? ready : never);
};
const Comments = () => {
  renders++;
  const [page, set] = useState(0);
  setPage = set;
  return use(page === 0 ? ready : never);
};
const Filter = ({query}: {query: number}) => h('p', null, useDeferredValue(query));
const App = () => {
  const [query, set] = useState(0);
  setQuery = set;
  return [
    h(Filter, {key: 'filter', query}),
    h(Comments, {key: 'comments'}),
    h(Results, {key: 'results', query}),
  ];
};

createRoot(document.getElementById('root')!).render(h(App));
await sleep(200);
setQuery(1);
setPage(1);
startTransition(() => setPage(2));
await sleep(500);
renders = 0;
await sleep(1000);
console.log(`${renders} renders of Comments in a second in which nothing changed. Expected 0.`);
process.exit(renders > 10 ? 1 : 0);
