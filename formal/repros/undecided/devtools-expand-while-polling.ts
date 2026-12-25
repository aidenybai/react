/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * DevTools asks for the selected component every second. When the user expands an object of it
 * while such a request is on its way, and the component has changed, the panel never shows the
 * object: `checkForUpdate` (`inspectedElementCache.js`) replaces the cache that waits for it by
 * the answer without the path. The answer with the path then has no reader, also when it has
 * newer props, and the backend has nothing new to say until the component changes again.
 *
 * Undecided, because it runs the source of React with a small backend, not a package: the code
 * is from https://github.com/react/react/pull/38723, which is newer than react-devtools-inline
 * 8.0.1. Run `node src/source.ts devtools` first.
 */
import {check, finish} from '../../src/devtools-repro.ts';
import {
  answer,
  change,
  expand,
  inspector,
  poll,
  requests,
  select,
} from '../../src/devtools-inspector.ts';

const answerAll = async () => {
  while (requests.length > 0) await answer();
};
const run = async (changeProps: () => void): Promise<string> => {
  await poll();
  changeProps();
  await expand();
  await answerAll();
  for (let second = 0; second < 5; second++) {
    await poll();
    await answerAll();
  }
  return inspector.shown;
};
await select(2);
await answerAll();
const same = await run(() => {});
await select(3);
await answerAll();
const changed = await run(() => change(3));
process.stdout.write(
  `the version of the props and of the expanded object: ${same}, and ${changed}\n`,
);
check(same === '0 0', 'the object does not open');
finish(changed, '1 1', '1 closed');
