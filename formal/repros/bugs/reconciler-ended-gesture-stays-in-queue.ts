/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * `unstable_startGestureTransition` returns a function that ends the gesture,
 * and `cancelScheduledGesture` promises: "If we're not going to commit this
 * gesture we can stop the View Transition right away and delete the scheduled
 * gesture from the pending queue."
 *
 * A gesture that started second stays in the queue forever when the first ends
 * before it. Its view transition never stops, so the page stays frozen, and no
 * later gesture shows. `cancelScheduledGesture` makes the second one the head
 * but leaves its `prev`, so its own end takes it for one that waits.
 * `stopCommittedGesture` clears `prev` in the same place.
 */
import {createTimeline, loadGestures, settle} from '../../src/reconciler-gestures.ts';

const {React, root, countRunning} = await loadGestures();
let move: (position: string) => void = () => {};
const App = () => {
  const [position, setPosition] = React.useOptimistic('start');
  move = setPosition;
  return React.createElement(React.ViewTransition, null, React.createElement('p', null, position));
};
root.render(React.createElement(App));
await settle();

const start = async (position: string): Promise<() => void> => {
  const end = React.unstable_startGestureTransition(createTimeline(), () => move(position));
  await settle();
  return end;
};

const endFirst = await start('left');
const endSecond = await start('up');
endFirst();
await settle();
endSecond();
await settle();
const endThird = await start('right');
endThird();
await settle();

const isBug = countRunning() > 0;
console.log(
  isBug
    ? 'The bug is there: all gestures ended, and a view transition still runs'
    : 'The bug is gone: no view transition runs after the last gesture',
);
process.exit(isBug ? 1 : 0);
