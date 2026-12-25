/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/**
 * The settings of the Components tab offer a filter for elements of type "profiler".
 * It hides nothing: `getElementTypeForFiber` looks for the symbol of `<Profiler>` in
 * `fiber.type`, and React sets only `fiber.elementType` for it
 * (`createFiberFromProfiler`). DevTools takes it for an unknown element, and the
 * filter for "other" elements hides it instead.
 */
import {finish, settle} from '../../src/devtools-repro.ts';
import {start} from '../../src/devtools-page.ts';

const OTHER = 9;
const PROFILER = 10;
const {React, ReactDOMClient, container, store, print, waitForTree} = await start();
const App = () =>
  React.createElement(
    React.Profiler,
    {id: 'page', onRender: () => {}},
    React.createElement('p', null, 'text'),
  );
ReactDOMClient.createRoot(container).render(React.createElement(App));
await waitForTree('App\n  Profiler\n    p');
const hide = async (value: number) => {
  store.componentFilters = [{type: 1, value, isEnabled: true}];
  await settle();
  return print();
};
console.log(print());
const withoutOthers = await hide(OTHER);
console.log(`without other elements:\n${withoutOthers}`);
const withoutProfilers = await hide(PROFILER);
console.log(`without profilers:\n${withoutProfilers}`);
finish(withoutProfilers, 'App\n  p', 'App\n  Profiler\n    p', 'the profiler is still there');
