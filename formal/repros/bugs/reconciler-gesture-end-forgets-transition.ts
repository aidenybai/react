/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * A transition that starts during a gesture of `unstable_startGestureTransition`
 * waits for the gesture's view transition. When the gesture ends, it should
 * commit: `cancelScheduledGesture` clears the gesture lane, and
 * `restartGestureRoot` calls `ensureRootIsScheduled` for what is left.
 *
 * It never commits. React goes idle, and the update shows only with the next
 * unrelated one. The commit that was held back for the gesture stays in
 * `root.cancelPendingCommit`: `restartGestureRoot` drops it only while
 * `pendingEffectsLanes` is the gesture lane, which React resets as soon as the
 * animation starts. A root with such a commit gets no task. For the same reason
 * a second gesture that waits for the first never starts when that ends.
 *
 * The way back from a gesture is such a transition too. When a first gesture
 * commits its end state and a second one ends without that, the page keeps the
 * end state of the first for good.
 */
import {createTimeline, loadGestures, settle} from '../../src/reconciler-gestures.ts';

const {React, root, countRunning} = await loadGestures();
let swipe: (position: string) => void = () => {};
let load: (page: string) => void = () => {};
const App = () => {
  const [page, setPage] = React.useState('old');
  const [position, setPosition] = React.useOptimistic('start');
  load = setPage;
  swipe = setPosition;
  return React.createElement(
    React.ViewTransition,
    null,
    React.createElement('p', null, `${page} ${position}`),
  );
};
root.render(React.createElement(App));
await settle();

const end = React.unstable_startGestureTransition(createTimeline(), () => swipe('left'));
await settle();
const isShown = countRunning() === 1;
React.startTransition(() => load('new'));
await settle();
end();
// Far more than React needs.
for (let count = 0; count < 10; count++) await settle();

const isBug = isShown && document.getElementById('root')!.textContent === 'old start';
console.log(
  isBug
    ? 'The bug is there: the gesture ended, and the transition never commits'
    : 'The bug is gone: the transition commits after the gesture',
);
process.exit(isBug ? 1 : 0);
