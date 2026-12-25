/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/**
 * The search of the Profiler selects a component, and says which result it is. "Keep the
 * selected fiber in sync with the current search match" (`ProfilerContext.js`): when the user
 * goes to a commit with fewer results, the first one is selected, but the field says that it
 * is the last: `SearchInput.js` limits the old number, and `ProfilerContext.js` starts again.
 * No result is marked in the chart, and "next" stays at the first.
 */
import {check, finish, settle, until} from '../../src/devtools-repro.ts';
import {start} from '../../src/devtools-page.ts';

const {React, ReactDOMClient, container, store, open, window} = await start();
/** The flamegraph leaves out what is narrower than five pixels. */
const work = () => {
  const start = performance.now();
  while (performance.now() - start < 30);
  return null;
};
const items: Array<() => null> = [
  function ItemA() {
    return work();
  },
  function ItemB() {
    return work();
  },
  function ItemC() {
    return work();
  },
];
const App = ({count}: {count: number}) =>
  items.slice(0, count).map(Item => React.createElement(Item, {key: Item.name}));
const root = ReactDOMClient.createRoot(container);
const render = async (count: number) => {
  root.render(React.createElement(App, {count}));
  await until(`DevTools shows ${count} items`, () => store.numElements === count + 1);
  await settle();
};
await render(1);
const ui = await open();
const tab: any = await until('the tab of the Profiler', () =>
  ui.querySelector('[data-testname="TabBarButton-profiler"] input, input[value="profiler"]'),
);
tab.click();
await settle();
store.profilerStore.startProfiling();
await until('the profile starts', () => store.profilerStore._isBackendProfiling);
await render(3);
await render(2);
store.profilerStore.stopProfiling();
await until(
  'the profile arrives',
  () => !store.profilerStore.isProcessingData && store.profilerStore.profilingData,
);
await settle();

const click = async (what: string, selector: string) => {
  const button: any = await until(what, () => ui.querySelector(selector));
  button.click();
  await settle();
};
await click('the button of the search', '[data-testname="ProfilerSearchButton"]');
const input: any = await until('the search field', () =>
  ui.querySelector('[data-testname="ProfilerSearchInput-Input"]'),
);
Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!.call(
  input,
  'Item',
);
input.dispatchEvent(new window.Event('input', {bubbles: true}));
await settle();
/** The number of the result, and the component on the right. */
const show = (): string => {
  const number = ui.querySelector('[data-testname="ProfilerSearchInput-ResultIndexInput"]').value;
  return `${number}: ${/Item[ABC]/.exec(ui.querySelector('[class^="RightColumn"]').textContent)}`;
};
check(show() === '1: ItemA', `the search starts at ${show()}`);
const next = '[data-testname="ProfilerSearchInput-NextButton"]';
await click('the button for the next result', next);
check(show() === '2: ItemB', `the next result is ${show()}`);
await click('the button for the next result', next);
check(show() === '3: ItemC', `the last result is ${show()}`);
await click('the button for the next commit', '[data-testname="SnapshotSelector-NextButton"]');
const seen = show();
await click('the button for the next result', next);
console.log(`The commit with two results shows "${seen}", and after "next" it shows "${show()}"`);
finish(
  seen === '2: ItemB' ? '1: ItemA' : seen,
  '1: ItemA',
  '2: ItemA',
  'the number belongs to another result',
);
