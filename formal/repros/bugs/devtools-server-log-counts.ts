/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/**
 * DevTools counts the errors and warnings of each component. When a Server Component comes
 * again from the server, "we replace all the previous logs with the ones associated with the
 * new ones rather than merging" (`fiber/renderer.js`). But `recordConsoleLogs` compares only
 * the sum of both counts: when the first response had an error and the next one has a warning
 * instead, the component keeps its error in the tree, and has no warning.
 */
import {check, finish, settle, until} from '../../src/devtools-repro.ts';
import {start} from '../../src/devtools-page.ts';
import {openServerPage, renderOnServer} from '../../src/devtools-server.ts';

const responses = ['error', 'warn'].map(method => renderOnServer(`console.${method}('old');`));
const devtools = await start();
const {find, store} = devtools;
const show = openServerPage(devtools);
await settle();
const showCounts = () => {
  const {errorCount, warningCount} = store.getErrorAndWarningCountForElementID(find('Article').id);
  return `${errorCount} errors, ${warningCount} warnings`;
};
show(responses[0]);
const {id} = await until('DevTools shows the component', () => find('Article'));
await settle();
check(showCounts() === '1 errors, 0 warnings', `the first response has ${showCounts()}`);
show(responses[1]);
await settle();
check(find('Article').id === id, 'the component is another one');
console.log(`after an error, and then a response with a warning: ${showCounts()}`);
finish(
  showCounts(),
  '0 errors, 1 warnings',
  '1 errors, 0 warnings',
  'the counts are those of the first response',
);
