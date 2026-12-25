/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The left arrow key collapses the selected component in the Components tab, or
 * selects its parent. When the user collapsed an ancestor with the mouse before,
 * the selection stays on the hidden component, and the key collapses that one.
 * `toggleIsCollapsed` then takes its rows from all ancestors, also from those
 * above the collapsed one, which count none of them. The last rows of the tree
 * disappear, and expanding everything again doesn't bring them back.
 */
import {finish, settle, until} from '../../src/devtools-repro.ts';
import {pressInTree, search, start, waitForSelected} from '../../src/devtools-page.ts';

const {React, ReactDOMClient, container, open, window, waitForTree} = await start();
const Show = ({children}: any) => children ?? null;
const named = (name: string) =>
  Object.defineProperty((props: any) => Show(props), 'name', {value: name});
const [App, Page, List, Item, Footer] = ['App', 'Page', 'List', 'Item', 'Footer'].map(named);
const h = React.createElement;
ReactDOMClient.createRoot(container).render(
  h(App, null, h(Page, null, h(List, null, h(Item))), h(Footer)),
);
await waitForTree('App\n  Page\n    List\n      Item\n  Footer');

const ui = await open();
const getRows = (): Array<string> =>
  [...ui.querySelectorAll('[data-testname="ComponentTreeListItem"]')].map(row => row.textContent);
const clickArrow = async (name: string) => {
  const row = await until(
    `a row for ${name}`,
    () => ui.querySelectorAll('[data-testname="ComponentTreeListItem"]')[getRows().indexOf(name)],
  );
  const arrow = row.querySelector('[class^="ExpandCollapseToggle___"]');
  arrow.dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
  await settle();
};
const expectRows = (rows: string) => until(`rows ${rows}`, () => getRows().join(' ') === rows);
await expectRows('App Page List Item Footer');
const rows = getRows();
console.log(`rows: ${rows.join(' ')}`);
await search(ui, 'List');
await waitForSelected(ui, 'List');
await clickArrow('Page');
await expectRows('App Page Footer');
console.log(`List selected, Page collapsed: ${getRows().join(' ')}`);
await pressInTree(ui, 'ArrowLeft');
console.log(`left arrow key: ${getRows().join(' ')}`);
await clickArrow('Page');
if (getRows().includes('List') && !getRows().includes('Item')) await clickArrow('List');
console.log(`all expanded: ${getRows().join(' ')}`);
finish(getRows().join(' '), rows.join(' '), 'App Page List Item', 'the tree lost rows');
