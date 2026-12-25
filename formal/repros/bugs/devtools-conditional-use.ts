/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * "Unlike React Hooks, `use` can be called within loops and conditional
 * statements like `if`" (https://react.dev/reference/react/use). While the
 * Profiler records why each component rendered, DevTools compares the Hooks of two
 * renders by position (`getChangedHooksIndices`) and expects as many in both.
 * When a component calls `use` in one render and not in the next, it reads a Hook
 * that isn't there and throws in the middle of a commit. The store never gets the
 * rest of that commit, and keeps the tree from before it.
 */
import {check, finish, settle, until} from '../../src/devtools-repro.ts';
import {start} from '../../src/devtools-page.ts';

const {React, ReactDOMClient, container, store, print} = await start();
const errors: Array<string> = [];
console.error = (...args: Array<unknown>) => {
  errors.push(args.map(String).join(' '));
};
const Theme = React.createContext('light');
const Child = () => null;
const App = ({isThemed, hasChild}: {isThemed: boolean; hasChild: boolean}) => {
  if (isThemed) React.use(Theme);
  React.useState(0);
  return hasChild ? React.createElement(Child) : null;
};

/** Whether the Components tab has the child that the last of two renders mounts. */
const profile = async (isRecordingReasons: boolean) => {
  const root = ReactDOMClient.createRoot(container);
  root.render(React.createElement(App, {isThemed: true, hasChild: false}));
  await settle();
  check(print() === 'App', 'DevTools shows something else before the profile');
  store.recordChangeDescriptions = isRecordingReasons;
  store.profilerStore.startProfiling();
  await until('the profile starts', () => store.profilerStore._isBackendProfiling);
  root.render(React.createElement(App, {isThemed: false, hasChild: true}));
  await settle();
  const text = print();
  store.profilerStore.stopProfiling();
  await settle();
  console.log(`${isRecordingReasons ? 'with' : 'without'} reasons:\n${text}`);
  const isShown = /Child/.test(text);
  if (isShown) {
    root.unmount();
    await settle();
  }
  return isShown;
};
check(await profile(false), 'the child is missing without reasons too');
const isShown = await profile(true);
console.log(errors.map(error => error.split('\n')[0]).join('\n'));
const isThrown = errors.some(error => error.includes('React instrumentation encountered an error'));
finish(
  `${isShown ? 'shown' : 'missing'}${isThrown ? ', and DevTools threw' : ''}`,
  'shown',
  'missing, and DevTools threw',
  'the component that mounted is missing',
);
