// @mutant react-native-renderer/src/ReactFabricEventEmitter.js :: if (stateNode != null) { => if (false) {
// @mutant react-native-renderer/src/ReactFabricFlushSync.js :: setCurrentUpdatePriority(previousUpdatePriority); => void 0;
// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: const forceSync = !disableSchedulerTimeoutInWorkLoop && didTimeout; => const forceSync = false; if (!forceSync) return performWorkOnRootViaSchedulerTask.bind(null, root);
import {world} from '../../src/World.ts';
import * as Native from '../../.source/commit-fabric/formal/host/FabricNative.js';
import * as React from '../../.source/commit-fabric/packages/react/src/ReactClient.js';
import * as Compat from '../../.source/commit-fabric/packages/react-native-renderer/src/ReactNativePublicCompat.js';
import * as Fabric from '../../.source/commit-fabric/packages/react-native-renderer/src/ReactFabric.js';

/**
 * Events of the native side, which has a handle of each view, `flushSync` and the functions that
 * React Native exports for a ref. `b` comes and goes, and an event for it can come late.
 */
const limit = 4;
const native: any = Native.native;
const surface = 11;
let updates = 0;
let events = 0;
let count = 0;
let hasView = true;
let problem = '';
const refs: Record<string, any> = {a: null, b: null};
/** The handle of `b` that the native side got first. */
let handle: any = null;

const App = () => {
  React.useLayoutEffect(() => {});
  return React.createElement(
    'p',
    {value: count, ref: attachA},
    hasView ? React.createElement('b', {ref: attachB}) : null,
  );
};
const attachA = (view: any) => {
  refs.a = view;
};
const attachB = (view: any) => {
  refs.b = view;
};
const render = () => Fabric.render(React.createElement(App), surface, null, true);
Fabric.flushSync(() => void render());
world.runMicrotasks();
world.settle();
handle = refs.b.handle;

export const update = (change: 'count' | 'view', how: 'default' | 'flushSync') => {
  if (updates === limit || !world.idle) return;
  updates++;
  if (change === 'count') count++;
  else hasView = !hasView;
  world.event(() => {
    if (how === 'default') return void render();
    Fabric.flushSync(() => void render());
    // It is on the screen before `flushSync` returns.
    if (native.roots.get(surface)[0].props.value !== count) problem = 'flushSync is late';
    if ((refs.b !== null) !== hasView) problem = 'A ref is late';
  });
  // `flushSync` leaves no trace: the priority of the next update is its own.
  if (how === 'default' && world.tasks.length === 0) problem = 'An update is too early';
};

/** @fair */
export const run = () => {
  world.runTask();
};

/** Every listener for the event or for all events hears it, then the view, unless it has gone. */
export const send = () => {
  if (events === 2) return;
  events++;
  native.events = [];
  const wasThere = refs.b !== null && refs.b.handle === handle;
  const tag = wasThere ? refs.b.tag : null;
  world.event(() => native.onEvent(handle, 'topClick', {}));
  const wanted = [
    ['topClick', 'topClick'],
    ['*', 'topClick'],
    [tag, 'topClick'],
  ];
  // Until a passive effect clears it, a fiber that has gone still has its view.
  const isLate = !wasThere && !world.idle;
  if (!isLate && JSON.stringify(native.events) !== JSON.stringify(wanted)) {
    problem = `The event went to ${JSON.stringify(native.events)}`;
  }
};

export const sendsEvents = () => problem === '';

/** The functions for a ref find the committed node and its tag. */
export const findsTheNode = () => {
  if (!world.idle) return true;
  const [view] = native.roots.get(surface);
  return (
    Compat.findNodeHandle(refs.a) === view.tag &&
    Compat.findNodeHandle(null) === null &&
    Compat.findNodeHandle(7) === 7 &&
    Compat.getNodeFromInternalInstanceHandle(refs.a.handle).props.value === count &&
    (refs.b === null
      ? view.children.length === 0
      : view.children[0].tag === Compat.findNodeHandle(refs.b)) &&
    Fabric.getPublicInstanceFromInternalInstanceHandle(refs.a.handle) === refs.a &&
    Fabric.getPublicInstanceFromRootTag(surface)!.rootTag === surface
  );
};

/**
 * The work ends, and what the app asked for last stays.
 * @eventuallyAlways
 */
export const finishes = () => world.idle && findsTheNode();
