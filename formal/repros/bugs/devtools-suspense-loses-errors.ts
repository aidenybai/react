/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * DevTools counts the errors that a component logged until the user clears them
 * (store-test.js, "inline errors and warnings"). When the boundary around the
 * component suspends again, its content leaves the tree, and it comes back with
 * the same component instance when the data is there. Its errors do not come back:
 * the store dropped them, and the backend sends a count only when it changes.
 * `inspectElement` still has them.
 */
import {check, finish, settle, until} from '../../src/devtools-repro.ts';
import {start} from '../../src/devtools-page.ts';

const {React, ReactDOMClient, container, store, bridge, find} = await start();
bridge.send('updateHookSettings', {
  appendComponentStack: false,
  breakOnConsoleErrors: false,
  showInlineWarningsAndErrors: true,
  hideConsoleLogsInStrictMode: false,
});
await settle();

const LogsOnce = React.memo(() => {
  console.error('logged by the component');
  return null;
});
const never = new Promise(() => {});
const Data = ({isLoading}: {isLoading: boolean}) => {
  if (isLoading) React.use(never);
  return null;
};
const content = React.createElement(LogsOnce);
const App = ({isLoading}: {isLoading: boolean}) =>
  React.createElement(
    React.Suspense,
    {fallback: null},
    content,
    React.createElement(Data, {isLoading}),
  );
const root = ReactDOMClient.createRoot(container);
const show = async (isLoading: boolean): Promise<number> => {
  root.render(React.createElement(App, {isLoading}));
  await until(isLoading ? 'the content goes away' : 'the content is there', () =>
    isLoading ? find('Data') === undefined : find('Data') !== undefined,
  );
  await settle();
  return store.componentWithErrorCount;
};
const before = await show(false);
await show(true);
const after = await show(false);
console.log(`components with errors: ${before}, and ${after} after its boundary suspended once`);
check(before === 1, 'DevTools does not count the error');
finish(String(after), '1', '0', 'the errors are gone');
