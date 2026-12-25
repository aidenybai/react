/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The Components tab follows every update of the page, with any component filters.
 * Here "hide Suspense" is on, and a server component returned a boundary that waits
 * for data. When the page shows a boundary from the client at that place instead,
 * the backend sends an order of children that the store doesn't have: the store
 * throws, and the Components tab shows its error screen.
 */
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {check, collectErrors, finish, settle} from '../../src/devtools-repro.ts';
import {start} from '../../src/devtools-page.ts';

const require = createRequire(import.meta.url);
const server = `
const React = require('react');
const {renderToReadableStream} = require('react-server-dom-webpack/server.node');
const Article = () => React.createElement(React.Suspense, {fallback: null}, new Promise(() => {}));
const reader = renderToReadableStream(React.createElement(Article), {}).getReader();
let sent = 0;
const next = () => reader.read().then(({value}) => {
  sent += value.length;
  process.stdout.write(value);
  return next();
});
next();
// The boundary waits for ever, so the server is done when it has sent the rest.
let last = 0;
const stop = () => {
  if (sent > 0 && sent === last) process.exit(0);
  last = sent;
  setTimeout(stop, 200);
};
stop();
`;
const {stdout} = spawnSync(process.execPath, ['--conditions', 'react-server', '-e', server], {
  cwd: import.meta.dirname,
});

const SUSPENSE = 12;
const {React, ReactDOMClient, container, store, print, waitForTree} = await start({
  filters: [{type: 1, value: SUSPENSE, isEnabled: true}],
});
Object.assign(globalThis, {__webpack_require__: () => {}});
(globalThis as any).__webpack_require__.u = () => '';
const {createFromReadableStream} = require('react-server-dom-webpack/client.browser');
check(stdout.length > 0, 'the server sent nothing');
const article = createFromReadableStream(
  new ReadableStream({start: controller => controller.enqueue(new Uint8Array(stdout))}),
);

collectErrors();
const errors: Array<string> = [];
store.addListener('error', (error: Error) => errors.push(error.message));
const Title = () => null;
const Text = () => null;
const root = ReactDOMClient.createRoot(container);
React.startTransition(() => root.render(article));
await waitForTree('Article');
console.log(`from the server:\n${print()}`);
root.render(
  React.createElement(
    React.Suspense,
    {fallback: null},
    React.createElement(Title),
    React.createElement(Text),
  ),
);
await settle();
console.log(`from the client:\n${print()}`);
errors.forEach(message => console.log(`the store: ${message}`));
finish(
  [print(), ...errors].join(': '),
  'Title\nText',
  'Article: Children cannot be added or removed during a reorder operation.',
  'the store does not follow the page',
);
