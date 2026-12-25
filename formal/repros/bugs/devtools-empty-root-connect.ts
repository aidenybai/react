/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The store shows the tree of the page, however late DevTools opens: the backend
 * sends the mounted roots when it connects (`flushInitialOperations` in
 * `fiber/renderer.js`). When a root has rendered nothing but an empty value, such as `cond && <App />`, by the time that DevTools opens,
 * the first component that it renders breaks the store: the backend had already
 * sent the root for the mounted root, does not note it as mounted because it has
 * no child, and sends it again. The Components tab then shows an error screen.
 * Known: https://github.com/react/react/pull/37826 is open.
 */
import {collectErrors, finish, settle} from '../../src/devtools-repro.ts';
import {start} from '../../src/devtools-page.ts';

const {React, ReactDOMClient, container, store, print, activate} = await start({connect: false});
collectErrors();
const errors: Array<string> = [];
store.addListener('error', (error: Error) => errors.push(error.message));

const App = () => null;
const root = ReactDOMClient.createRoot(container);
root.render(false);
await settle();
await activate();
root.render(React.createElement(App));
await settle();

console.log(`the tree: ${print() || 'empty'}`);
errors.forEach(message => console.log(`the store: ${message}`));
finish(
  [print() || 'empty', ...errors].join(': '),
  'App',
  'empty: Cannot add node "2" because a node with that id is already in the Store.',
  'the store does not show App',
);
