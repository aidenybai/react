// @mutant react-noop-renderer/src/createReactNoop.js :: layoutCallback(); => void 0;
// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: const forceSync = !disableSchedulerTimeoutInWorkLoop && didTimeout; => const forceSync = false; if ((lanes & 4194048) !== 0) return performWorkOnRootViaSchedulerTask.bind(null, root);
import {world} from '../../src/World.ts';
import {noop} from '../../.source/commit-noop-experimental/formal/host/NoopMutation.js';
import * as React from '../../.source/commit-noop-experimental/packages/react/src/ReactClient.js';
import * as Noop from '../../.source/commit-noop-experimental/packages/react-noop-renderer/src/ReactNoop.js';

/**
 * A `<ViewTransition>` in the noop renderer, which has no browser to wait for: a commit with a view
 * transition does at once what any other commit does. It can't clone its nodes, so a gesture throws
 * "Not yet implemented.", which must not harm the app.
 */
type Tree = 'a' | 'ab' | 'ba' | '';

// Without this every view transition throws: repros/undecided/commit-noop-view-transition.ts.
noop.passesState = false;

const {_Scheduler: Scheduler, createRoot, flushSync}: any = Noop;
const {ViewTransition, addTransitionType, unstable_startGestureTransition}: any = React;
const limit = 2;
let updates = 0;
let tree: Tree = 'a';
let starts = 0;
let end: (() => void) | null = null;
let swipe: (isSwiped: boolean) => void = () => {};
/** The version whose effects run, by the kind of the effect. */
let layout: number | null = null;
let passive: number | null = null;
let problem = '';
/** Whether the renderer has said that it has no gestures. */
let isRefused = false;

const App = ({tree, version}: {tree: string; version: number}) => {
  const [isSwiped, setSwiped] = (React as any).useOptimistic(false);
  swipe = setSwiped;
  React.useLayoutEffect(() => {
    if (layout !== null) problem = 'Two layout effects run';
    layout = version;
    return () => {
      layout = null;
    };
  }, [version]);
  React.useEffect(() => {
    if (passive !== null) problem = 'Two passive effects run';
    passive = version;
    return () => {
      passive = null;
    };
  }, [version]);
  return [...(isSwiped ? `${tree}c` : tree)].map(type =>
    React.createElement(
      ViewTransition,
      {key: type, onEnter: hear, onExit: hear, onUpdate: hear},
      React.createElement(type, {prop: version}),
    ),
  );
};
/** There is no animation, so there is nothing to tell. */
const hear = () => {
  problem = 'An event of a view transition runs';
};

const root = createRoot();
const render = () => root.render(React.createElement(App, {tree, version: updates}));
flushSync(render);
/** Runs a part of an action, in which React may try the gesture. */
const attempt = (run: () => void) => {
  try {
    world.event(run);
  } catch (error) {
    if (end === null || (error as Error).message !== 'Not yet implemented.') throw error;
    isRefused = true;
    world.runMicrotasks();
  }
};
/** A commit asks for a paint, so its passive effects are left for the next call. */
const flush = () => attempt(() => void Scheduler.unstable_flushUntilNextPaint());
const isIdle = () => !Scheduler.unstable_hasPendingWork();
while (!isIdle()) flush();

const print = () =>
  root
    .getChildren()
    .map((node: any) => `${node.type}${node.prop}`)
    .join();

export const update = (next: Exclude<Tree, 'a'>, how: 'default' | 'transition') => {
  if (updates === limit) return;
  // The second one is a transition, which is what can have an animation.
  if (updates === 1 && how === 'default') return;
  updates++;
  tree = next;
  attempt(() => {
    if (how === 'default') render();
    else {
      React.startTransition(() => {
        addTransitionType('type');
        render();
      });
    }
  });
};

export const start = () => {
  if (starts === 1) return;
  starts++;
  attempt(() => {
    end = unstable_startGestureTransition({}, () => swipe(true));
  });
};

/** @fair */
export const stop = () => {
  if (end === null) return;
  attempt(end);
  end = null;
};

/** @fair */
export const run = () => {
  // React would try the gesture again and again, with new nodes each time.
  if (end === null || !isRefused) flush();
};

export const runsEffectsOnce = () => problem === '';

export const showsItsVersion = () => {
  // The gesture is tried first, so updates wait until it ends.
  if (!isIdle() || end !== null) return true;
  return (
    print() === [...tree].map(type => `${type}${updates}`).join() &&
    layout === updates &&
    passive === updates
  );
};

/** The page of the gesture, which has a `c`, is never on the screen. */
export const refusesTheGesture = () =>
  !print().includes('c') && (!isIdle() || end === null || isRefused);

/**
 * The work ends, and what the app asked for last stays.
 * @eventuallyAlways
 */
export const finishes = () => isIdle() && end === null && showsItsVersion();
