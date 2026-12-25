/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The Components tab can name Hooks after their variables. "When Fast Refresh updates a component,
 * any cached AST metadata may be invalid", so the panel clears the names then
 * (`InspectedElementContext.js`, https://github.com/facebook/react/pull/21891). It listens for that
 * only when the names were loaded before the panel mounted: the effect reads
 * `purgeCachedMetadataRef` once. Usually nobody has asked for names by then. So a variable that
 * gets another name in an edit keeps the old one in DevTools, also when the user selects another
 * component and comes back. After an edit that moves the Hook to another line it has no name.
 */
import {check, finish, settle, until} from '../../src/devtools-repro.ts';
import {search, start, waitForSelected} from '../../src/devtools-page.ts';
import {createRequire} from 'node:module';

const {React, ReactDOMClient, container, open, window, waitForTree} = await start();
const Refresh = createRequire(import.meta.url)('react-refresh/runtime');
Refresh.injectIntoGlobalHook(window);

/** The name of the variable in the file of `App`. */
let variable = 'count';
/** What a bundler does for each version of the file. The Hook stays in its line. */
const define = (version: string) => {
  const App = () => {
    React.useState(1);
    return version;
  };
  Refresh.register(App, 'App');
  return App;
};
const App = define('first version');
const Other = () => null;
ReactDOMClient.createRoot(container).render(
  React.createElement(React.Fragment, null, React.createElement(App), React.createElement(Other)),
);
await waitForTree('App\nOther');

/** What `import('react-devtools-inline/hookNames')` returns, for a file with one Hook. */
let purges = 0;
const hookNames = {
  parseHookNames: async (hooks: ReadonlyArray<{hookSource: any}>) =>
    new Map(
      hooks.map(({hookSource: {fileName, lineNumber, columnNumber}}) => [
        `${fileName}:${lineNumber}:${columnNumber}`,
        variable,
      ]),
    ),
  prefetchSourceFiles: () => {},
  purgeCachedMetadata: () => {
    purges++;
  },
};
// The package tells users to pass this function.
const ui = await open({hookNamesModuleLoaderFunction: () => Promise.resolve(hookNames)});
const getName = (): string | undefined =>
  ui.querySelector('[class*="HookName___"]')?.textContent.replace(/[()]/g, '');

await search(ui, 'App');
await waitForSelected(ui, 'App');
/** The button is there as long as the Hook has no name. */
const askForNames = async () => {
  const getButton = () => ui.querySelector('[data-testname="LoadHookNamesButton"]');
  await until('DevTools can name Hooks', () => getName() ?? getButton());
  getButton()?.click();
};
await askForNames();
const before = await until('the Hook has a name', getName);
check(before === 'count', `the Hook is ${before}`);

variable = 'total';
define('second version');
Refresh.performReactRefresh();
await until('the page has the edit', () => container.textContent === 'second version');
await settle();
await search(ui, 'Other');
await waitForSelected(ui, 'Other');
await search(ui, 'App');
await waitForSelected(ui, 'App');
await askForNames();
await until('the Hook has a name again', getName);
await settle();
console.log(`the variable is count, and DevTools says ${before}`);
console.log(`after an edit it is ${variable}, and DevTools says ${getName()} (${purges} purges)`);
finish(getName()!, variable, before!, 'DevTools keeps the old name');
