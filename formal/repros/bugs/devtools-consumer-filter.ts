/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/**
 * The components filter of type "context" hides providers and consumers. Since React 19
 * a consumer has a type of its own, `Symbol(react.consumer)`. `getDisplayNameForFiber`
 * and `inspectElementRaw` learned about it, but `getElementTypeForFiber` didn't: a
 * consumer is of an unknown type, and stays in the tree while the filter is on.
 */
import {finish, settle} from '../../src/devtools-repro.ts';
import {start} from '../../src/devtools-page.ts';

const CONTEXT = 2;
const {React, ReactDOMClient, container, store, print, waitForTree} = await start();
const Theme = React.createContext('light');
const App = () =>
  React.createElement(
    Theme.Provider,
    {value: 'dark'},
    React.createElement(Theme.Consumer, null, (theme: string) => theme),
  );
ReactDOMClient.createRoot(container).render(React.createElement(App));
await waitForTree('App\n  Context.Provider\n    Context.Consumer');
console.log(print());
store.componentFilters = [{type: 1, value: CONTEXT, isEnabled: true}];
await settle();
console.log(`without contexts:\n${print()}`);
finish(print(), 'App', 'App\n  Context.Consumer', 'the consumer is still there');
