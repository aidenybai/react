/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The owners tree of a component shows what it rendered, in the order and the
 * nesting of the page (storeOwners-test.js: "should show the proper owners list
 * order and contents after insertions and deletions"). It sorts by the index in
 * the Components tab. When a subtree is collapsed there, all of its elements have
 * the wrong index, and some of them move under another parent.
 */
import {finish} from '../../src/devtools-repro.ts';
import {start} from '../../src/devtools-page.ts';

const {React, ReactDOMClient, container, store, find, waitForTree} = await start();
const Panel = ({children}: any) => children;
const Title = () => null;
const Body = () => null;
const Footer = () => null;
const App = () => [
  React.createElement(Panel, {key: 1}, React.createElement(Title), React.createElement(Body)),
  React.createElement(Footer, {key: 2}),
];
ReactDOMClient.createRoot(container).render(React.createElement(App));
await waitForTree('App\n  Panel\n    Title\n    Body\n  Footer');

const show = (): string =>
  store
    .getOwnersListForElement(find('App').id)
    .map((element: any) => '  '.repeat(element.depth) + element.displayName)
    .join('\n');
const before = show();
store.toggleIsCollapsed(find('Panel').id, true);
const after = show();
console.log(`owners tree of App:\n${before}\n\nwith Panel collapsed:\n${after}`);
finish(after, before, 'App\n  Panel\n    Title\n  Footer\n    Body', 'Body is inside Footer');
