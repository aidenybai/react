/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The Components tab dims what is inside a hidden `<Activity>`
 * (`isInsideHiddenActivity`; store-test.js: "should dim nested visible Activity
 * inside a hidden Activity"). When an
 * outer Activity becomes visible and an inner one stays hidden, the content of
 * the inner one is no longer marked, though it is still hidden on the page.
 */
import {check, finish, settle, until} from '../../src/devtools-repro.ts';
import {start} from '../../src/devtools-page.ts';

const {React, ReactDOMClient, container, store, find} = await start();
const {Activity} = React;
const Leaf = () => React.createElement('p');
const App = ({mode}: {mode: string}) =>
  React.createElement(
    Activity,
    {mode},
    React.createElement(Activity, {mode: 'hidden'}, React.createElement(Leaf)),
  );
const root = ReactDOMClient.createRoot(container);
root.render(React.createElement(App, {mode: 'hidden'}));
await settle();
root.render(React.createElement(App, {mode: 'visible'}));
await settle();

await until('DevTools shows both', () => find('Activity', 1));
store.toggleIsCollapsed(find('Activity', 1).id, false);
const isHidden = container.querySelector('p').style.display === 'none';
const isMarked = find('Leaf').isInsideHiddenActivity;
console.log(`on the page the inner content is ${isHidden ? 'hidden' : 'visible'}`);
console.log(`in the store isInsideHiddenActivity is ${isMarked}`);
check(isHidden, 'the page shows the content');
finish(String(isMarked), 'true', 'false', 'DevTools shows hidden content as visible');
