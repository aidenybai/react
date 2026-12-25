/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/**
 * When a tab of DevTools fails, it looks for an issue with the same message on GitHub. If there is
 * one it links it ("Update existing issue"), and if not it offers to report a new one. It waits
 * three seconds for GitHub ("Only wait a little while for GitHub results before showing a
 * fallback", ErrorBoundary/cache.js). But that timer goes on after the answer, and then replaces
 * it with "not found". So with the next render, here after a look at another tab, the link is gone
 * and DevTools asks the user to report the issue again.
 */
import {check, finish, settle, until} from '../../src/devtools-repro.ts';
import {start} from '../../src/devtools-page.ts';

const {React, ReactDOMClient, container, store, open, window} = await start();
ReactDOMClient.createRoot(container).render(React.createElement(() => null));
await settle();
const ui = await open();

const issue = {title: 'Cannot add node', html_url: 'https://github.com/react/react/issues/1'};
let searches = 0;
const search = async (url: string) => {
  check(url.startsWith('https://api.github.com/search/issues'), `DevTools fetches ${url}`);
  searches++;
  return {json: async () => ({items: [issue]})};
};
for (const target of [globalThis, window]) (target as any).fetch = search;

const isLinked = (): boolean => ui.querySelector(`a[href="${issue.html_url}"]`) !== null;
const openTab = async (name: string) => {
  const tab: any = await until(`the tab ${name}`, () => ui.querySelector(`input[value="${name}"]`));
  tab.click();
  await settle();
};
// Any error of the store will do.
store.emit('error', new Error('Cannot add node "2" because a node with that id is already there'));
await until('DevTools links the issue', isLinked);
await openTab('profiler');
await openTab('components');
check(isLinked(), 'the link does not survive a look at another tab');

await new Promise(resolve => setTimeout(resolve, 3500));
await settle();
await openTab('profiler');
await openTab('components');
check(searches === 1, `DevTools searches ${searches} times`);
const isAsked = ui.textContent.includes('Report this issue');
finish(
  isLinked() ? 'the issue' : isAsked ? 'a form for a new issue' : 'nothing',
  'the issue',
  'a form for a new issue',
  'DevTools forgets the issue that it has found on GitHub',
);
