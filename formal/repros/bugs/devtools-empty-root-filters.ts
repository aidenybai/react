/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * A user can change the component filters at any time, and the tree follows
 * (storeComponentFilters-test.js). While a root of the page renders an empty
 * value, such as `cond && <App />`, the backend throws "Expected the root instance
 * to already exist when applying filters", and the filter does not apply to any
 * root.
 * Known: https://github.com/react/react/pull/37826 is open.
 */
import {collectErrors, finish, settle} from '../../src/devtools-repro.ts';
import {start} from '../../src/devtools-page.ts';

const {React, ReactDOMClient, window, store, print, waitForTree} = await start();

const App = () => null;
const createRoot = () => ReactDOMClient.createRoot(window.document.createElement('div'));
createRoot().render(false);
createRoot().render(React.createElement(App));
await waitForTree('App');
console.log(`before: ${print() || 'empty'}`);
const errors = collectErrors();
const HOST_COMPONENT = 7;
store.componentFilters = [{type: 1, value: HOST_COMPONENT, isEnabled: true}];
await settle();

console.log(`after "hide host components": ${print() || 'empty'}`);
errors.forEach(message => console.log(`the backend: ${message}`));
finish(
  [print(), ...errors].join(': '),
  'App',
  'App: Expected the root instance to already exist when applying filters',
  'the filter does not apply',
);
