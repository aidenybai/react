/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The Profiler rebuilds the tree of each commit from the operations that the
 * backend sent for it: "it's important that the operations and metadata arrays
 * align" (`flushPendingEvents` in `backend/fiber/renderer.js`). When a component
 * logs an error in an effect, the backend sends its count after the commit, as
 * operations of their own. The store takes those for a commit too, and every
 * later commit is shown with the tree of an earlier one: without the components
 * that mounted since. The ranked chart throws for those ("Could not find node with
 * id … in commit tree", also the title of issues such as #34337 and #35818, which
 * were closed without a reproduction).
 */
import {check, finish, settle, until} from '../../src/devtools-repro.ts';
import {start} from '../../src/devtools-page.ts';

const {React, ReactDOMClient, container, store, bridge, open, find} = await start();
bridge.send('updateHookSettings', {
  appendComponentStack: false,
  breakOnConsoleErrors: false,
  showInlineWarningsAndErrors: true,
  hideConsoleLogsInStrictMode: false,
});
/** Takes long enough to have a bar: the flamegraph leaves out what is narrower than five pixels. */
const Child = () => {
  const start = performance.now();
  while (performance.now() - start < 50);
  return null;
};
const App = ({step, logs}: {step: number; logs: boolean}) => {
  React.useEffect(() => {
    if (logs) console.error('logged by an effect');
  }, [step, logs]);
  return step === 2 ? React.createElement(Child) : null;
};
const root = ReactDOMClient.createRoot(container);
const render = async (step: number, logs: boolean) => {
  root.render(React.createElement(App, {step, logs}));
  await settle();
  check((find('Child') !== undefined) === (step === 2), `DevTools does not show step ${step}`);
};
await render(0, false);
const ui = await open();
const tab: any = await until('the tab of the Profiler', () =>
  ui.querySelector('[data-testname="TabBarButton-profiler"] input, input[value="profiler"]'),
);
tab.click();
await settle();

/** Records two commits. The second one mounts `Child`. */
const profile = async (logs: boolean) => {
  await render(0, false);
  store.profilerStore.startProfiling();
  await until('the profile starts', () => store.profilerStore._isBackendProfiling);
  await render(1, logs);
  await render(2, logs);
  store.profilerStore.stopProfiling();
  const {dataForRoots} = await until<any>(
    'the profile arrives',
    () => !store.profilerStore.isProcessingData && store.profilerStore.profilingData,
  );
  const [data] = dataForRoots.values();
  check(data.commitData.length === 2, `the profile has ${data.commitData.length} commits`);
  console.log(`commits: ${data.commitData.length}, operations: ${data.operations.length}`);
  await settle();
  const next: any = await until('the button for the next commit', () =>
    ui.querySelector('[data-testname="SnapshotSelector-NextButton"]'),
  );
  next.click();
  await settle();
  check(ui.textContent.includes('App ('), 'the flamegraph is empty');
  const isShown = /Child \(/.test(ui.textContent);
  console.log(`the flamegraph of the second commit ${isShown ? 'has' : 'lacks'} the new child`);
  return isShown;
};
const isRight = await profile(false);
const isRightWithLogs = await profile(true);
check(isRight, 'the profile is wrong without logs too');
finish(String(isRightWithLogs), 'true', 'false', 'the trees do not belong to the commits');
