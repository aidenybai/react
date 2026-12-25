/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * In the Components tab, Alt+Left selects the owner of the selected component and
 * Alt+Right goes back down to where that started (#19741: "left/right navigates
 * between owners"). When a search selected another component in
 * between, Alt+Right never returns: the reducer walks up the owners of the
 * component where Alt+Left started, looks for the selected one, and has no way
 * out at a component without an owner. The tab with DevTools freezes.
 */
import {finish, until} from '../../src/devtools-repro.ts';
import {getSelected, pressInTree, search, start, waitForSelected} from '../../src/devtools-page.ts';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

if (process.argv[2] !== 'page') {
  const page = spawn(process.execPath, [fileURLToPath(import.meta.url), 'page'], {
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  let output = '';
  let isOver = false;
  page.stdout.on('data', data => {
    output += data;
  });
  page.on('close', () => {
    isOver = true;
  });
  await until('the search selects Footer', () => {
    if (isOver) throw new Error('the page ended early');
    return output.includes('search for Footer');
  });
  // The other keys take some milliseconds. This one gets four seconds.
  const start = performance.now();
  await until('Alt+Right returns or hangs', () => isOver || performance.now() - start > 4000);
  page.kill('SIGKILL');
  process.stdout.write(output);
  const hasReturned = output.includes('Alt+Right:');
  finish(
    hasReturned ? 'returns' : isOver ? 'ends' : 'hangs',
    'returns',
    'hangs',
    'Alt+Right hangs',
  );
}

const {React, ReactDOMClient, container, open, waitForTree} = await start();
const Page = () => null;
const Footer = () => null;
const Layout = ({children}: any) => children;
const App = () =>
  React.createElement(Layout, null, React.createElement(Page), React.createElement(Footer));
ReactDOMClient.createRoot(container).render(React.createElement(App));
await waitForTree('App\n  Layout\n    Page\n    Footer');

const ui = await open();
await search(ui, 'Page');
await waitForSelected(ui, 'Page');
console.log('search for Page: Page');
await pressInTree(ui, 'ArrowLeft', {altKey: true});
await waitForSelected(ui, 'App');
console.log('Alt+Left: App');
await search(ui, 'Footer');
await waitForSelected(ui, 'Footer');
console.log('search for Footer: Footer');
await pressInTree(ui, 'ArrowRight', {altKey: true});
console.log(`Alt+Right: ${getSelected(ui)}`);
process.exit(0);
