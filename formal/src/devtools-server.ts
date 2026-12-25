/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/** For repros: what a server with the published `react-server-dom-webpack` sends, and its client. */
import {check} from './devtools-repro.ts';
import type {DevTools} from './devtools-page.ts';
import {spawnSync} from 'node:child_process';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);

/** The response for a Server Component `Article` whose body is `text`. */
export const renderOnServer = (text: string): Uint8Array => {
  const server = `
const React = require('react');
const {renderToPipeableStream} = require('react-server-dom-webpack/server.node');
const Article = () => {
  ${text}
  return React.createElement('p');
};
renderToPipeableStream(React.createElement(Article), {}).pipe(process.stdout);
`;
  const {stdout} = spawnSync(process.execPath, ['--conditions', 'react-server', '-e', server], {
    cwd: import.meta.dirname,
  });
  check(stdout.length > 0, 'the server sent nothing');
  return new Uint8Array(stdout);
};

/** Shows a response on the page. Errors and warnings of the server count as those of the page. */
export const openServerPage = ({React, ReactDOMClient, container, bridge}: DevTools) => {
  bridge.send('updateHookSettings', {
    appendComponentStack: false,
    breakOnConsoleErrors: false,
    showInlineWarningsAndErrors: true,
    hideConsoleLogsInStrictMode: false,
  });
  Object.assign(globalThis, {__webpack_require__: () => {}});
  (globalThis as any).__webpack_require__.u = () => '';
  const {createFromReadableStream} = require('react-server-dom-webpack/client.browser');
  const root = ReactDOMClient.createRoot(container);
  return (response: Uint8Array) => {
    const article = createFromReadableStream(
      new ReadableStream({
        start: controller => {
          controller.enqueue(response);
          controller.close();
        },
      }),
    );
    React.startTransition(() => root.render(article));
  };
};
