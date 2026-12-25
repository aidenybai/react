/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * `onDefaultTransitionIndicator` of an experimental root shows a loading state
 * for transitions that have none. The tests say that it "triggers the default
 * indicator while an async transition is ongoing".
 *
 * It stops too early. The update of a first action shares the indicator of all
 * actions until it commits. A second action that starts before that relies on
 * the same indicator, but the commit ends it: `releaseIsomorphicIndicator`
 * doesn't look whether an action still runs. The second action goes on, for as
 * long as it takes, without a loading state.
 */
import {loadIndicator, settle} from '../../src/reconciler-gestures.ts';

const {React, root, count} = await loadIndicator();
let show: (page: string) => void = () => {};
let load: () => void = () => {};
const data = new Promise<void>(resolve => {
  load = resolve;
});
const App = () => {
  const [page, setPage] = React.useState('home');
  show = setPage;
  if (page === 'profile') React.use(data);
  return page;
};
root.render(React.createElement(React.Suspense, null, React.createElement(App)));
await settle();

// The first action goes to a page that waits for its data.
React.startTransition(async () => {
  await settle();
  React.startTransition(() => show('profile'));
});
await settle();
await settle();
// The second one starts while the page waits.
let finish: () => void = () => {};
React.startTransition(
  () =>
    new Promise<void>(resolve => {
      finish = resolve;
    }),
);
await settle();
const before = count();
load();
await settle();
const isBug =
  document.getElementById('root')!.textContent === 'profile' && before === 1 && count() === 0;
finish();
await settle();
console.log(
  isBug
    ? 'The bug is there: the second action still runs, and the indicator has stopped'
    : 'The bug is gone: the indicator goes on until the second action is done',
);
process.exit(isBug ? 1 : 0);
