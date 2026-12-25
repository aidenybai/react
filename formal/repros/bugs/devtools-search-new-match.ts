/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * While a search is active in the Components tab, a component that mounts and
 * matches joins the results at its place in the tree: `TreeContext.js` says "Add
 * this item to the search results if it matches", and treeContext-test.js has
 * "should add newly mounted elements to the search results set if they match the
 * current text" (it mounts them after the other results only).
 * When it mounts before another result, that other result is put in twice, and
 * the new component is never reached.
 */
import {finish} from '../../src/devtools-repro.ts';
import {
  getSelected,
  goToNextResult,
  search,
  start,
  waitForSelected,
} from '../../src/devtools-page.ts';

const {React, ReactDOMClient, container, open, print, waitForTree} = await start();
const ItemOne = () => null;
const ItemTwo = () => null;
const ItemThree = () => null;
const App = ({isLong}: {isLong: boolean}) => [
  isLong ? React.createElement(ItemOne, {key: 1}) : null,
  React.createElement(ItemTwo, {key: 2}),
  React.createElement(ItemThree, {key: 3}),
];
const root = ReactDOMClient.createRoot(container);
root.render(React.createElement(App, {isLong: false}));
await waitForTree('App\n  ItemTwo\n  ItemThree');

const ui = await open();
await search(ui, 'Item');
await waitForSelected(ui, 'ItemTwo key="2"');
root.render(React.createElement(App, {isLong: true}));
await waitForTree('App\n  ItemOne\n  ItemTwo\n  ItemThree');

const visited: Array<string | null> = [];
for (let press = 0; press < 3; press++) {
  await goToNextResult(ui);
  visited.push(getSelected(ui));
}
console.log(`the tree:\n${print()}`);
console.log(`Enter in the search field, three times: ${visited.join(', ')}`);
finish(
  visited
    .map(text => text?.replace(/ .*/, ''))
    .sort()
    .join(),
  'ItemOne,ItemThree,ItemTwo',
  'ItemThree,ItemTwo,ItemTwo',
  'a match is skipped, and another one is there twice',
);
