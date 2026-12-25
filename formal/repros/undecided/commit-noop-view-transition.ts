/**
 * A view transition in `react-noop-renderer`, the renderer of React's own tests. `startViewTransition`
 * and `startGestureTransition` of a host config got a new first parameter, `suspendedState`, that
 * `createReactNoop.js` lacks. So it calls the transition types as `mutationCallback`, the commit
 * throws, and the root never updates again.
 *
 * Undecided, since the package isn't published and no test of React uses it with a view transition.
 * This runs the source of React, which `node src/source.ts commit-noop` prepares.
 */
import {world} from '../../src/World.ts';
import * as React from '../../.source/commit-noop/packages/react/src/ReactClient.js';
import * as Noop from '../../.source/commit-noop/packages/react-noop-renderer/src/ReactNoop.js';

const {_Scheduler: Scheduler, createRoot}: any = Noop;
const root = createRoot();
const messages: Array<string> = [];
const show = (value: number, wrap: (render: () => void) => void) => {
  const child = React.createElement('p', {prop: value});
  wrap(() => root.render(React.createElement(React.ViewTransition, null, child)));
  for (let turn = 0; turn < 3; turn++) {
    try {
      Scheduler.unstable_flushAllWithoutAsserting();
    } catch (error) {
      messages.push((error as Error).message);
    }
    world.runMicrotasks();
  }
  return root.getChildren()[0]?.prop;
};
show(1, render => render());
const second = show(2, render => React.startTransition(render));
const third = show(3, render => render());
console.log(
  `After the transition to 2 the screen has ${second}, and after an update to 3 ${third}`,
);
console.log(messages.join());
process.exit(second === 2 && third === 3 ? 0 : 1);
