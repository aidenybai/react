/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/**
 * The Profiler shows the commits of one root of the page at a time. When the user searches in
 * one of the later commits and then selects a root with fewer commits, the whole user interface
 * of DevTools throws ("getCommitTree(): Invalid commit"). `ProfilerContext.js` searches in the
 * commit with the old number of the new root: the hook that goes back to the first commit
 * (`useCommitFilteringAndNavigation.js`) sets it for the next render only.
 */
import {check, finish, settle, until} from '../../src/devtools-repro.ts';
import {start} from '../../src/devtools-page.ts';

const {React, ReactDOMClient, container, store, open, window} = await start();
const createRoot = (name: string) => {
  const target = window.document.createElement('div');
  container.append(target);
  const root = ReactDOMClient.createRoot(target);
  const Component = {[name]: () => null}[name];
  return async () => {
    root.render(React.createElement(Component));
    await settle();
  };
};
const renderFirst = createRoot('First');
const renderSecond = createRoot('Second');
await renderFirst();
await renderSecond();
const ui = await open();
const tab: any = await until('the tab of the Profiler', () =>
  ui.querySelector('[data-testname="TabBarButton-profiler"] input, input[value="profiler"]'),
);
tab.click();
await settle();
store.profilerStore.startProfiling();
await until('the profile starts', () => store.profilerStore._isBackendProfiling);
await renderFirst();
await renderFirst();
await renderSecond();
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
/** Goes to the second commit of the first root, selects the other root and goes back. */
const switchRoot = async (): Promise<string> => {
  await click('the button for the next commit', '[data-testname="SnapshotSelector-NextButton"]');
  const select: any = await until('the roots', () => ui.querySelector('select'));
  const [first, second] = [...select.options].map((option: any) => option.value);
  check(select.value === first, 'the first root is not selected');
  for (const value of [second, first]) {
    select.value = value;
    select.dispatchEvent(new window.Event('change', {bubbles: true}));
    await settle();
    if (ui.textContent === '') return 'DevTools is empty';
    check(select.value === value, `the root is ${select.value}`);
  }
  return 'it shows the root';
};
check((await switchRoot()) === 'it shows the root', 'it throws without a search too');
await click('the button of the search', '[data-testname="ProfilerSearchButton"]');
const input: any = await until('the search field', () =>
  ui.querySelector('[data-testname="ProfilerSearchInput-Input"]'),
);
Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!.call(
  input,
  'First',
);
input.dispatchEvent(new window.Event('input', {bubbles: true}));
await settle();
finish(await switchRoot(), 'it shows the root', 'DevTools is empty', 'DevTools throws and is gone');
