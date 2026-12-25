/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * DevTools dims what a component logs in the second render of Strict Mode, and
 * leaves the text as it is: "Dim the text color of the double logs if we're not
 * hiding them" (`hook.js`). For `console.log()`, which prints an empty line, it
 * prints "undefined".
 */
import {format} from 'node:util';
import {finish, settle, until} from '../../src/devtools-repro.ts';
import {start} from '../../src/devtools-page.ts';

const lines: Array<string> = [];
const write = console.log;
console.log = (...args: Array<unknown>) => {
  lines.push(format(...args).replace(/\x1b\[[\d;]*m/g, ''));
};
const {React, ReactDOMClient, container} = await start();
const App = () => {
  console.log();
  return null;
};
ReactDOMClient.createRoot(container).render(
  React.createElement(React.StrictMode, null, React.createElement(App)),
);
await until('Strict Mode renders twice', () => lines.length === 2);
await settle();
console.log = write;
console.log(`the two renders print ${JSON.stringify(lines)}`);
finish(lines.join(), ',', ',undefined', 'the second one prints something else');
