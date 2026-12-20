/**
 * Shared Real-React Import Hub & Root Harness — Full Reconciler + React Client + Host Boundary
 *
 * Directly re-exports React's actual source modules (mechanically Flow-stripped from packages/):
 *   - packages/react/src/ReactClient.js
 *   - packages/react-reconciler/src/ReactFiberReconciler.js
 *   - packages/react-reconciler/src/ReactFiberClassUpdateQueue.js
 *   - packages/react-reconciler/src/ReactFiberConcurrentUpdates.js
 *   - packages/react-reconciler/src/ReactFiber.js
 *   - packages/react-reconciler/src/ReactRootTags.js
 *   - packages/scheduler/src/forks/SchedulerMock.js
 *
 * Wired ONLY at React's official renderer host boundary (`formal/host/ReactFiberConfig.formal.js`).
 */

import { isDevToolsPresent } from "../.react-esm/packages/react-reconciler/src/ReactFiberDevToolsHook.js";
import * as React from "../.react-esm/packages/react/src/ReactClient.js";
import {
  createContainer,
  createHydrationContainer,
  flushSyncFromReconciler,
  flushSyncWork,
  updateContainer,
  updateContainerSync,
} from "../.react-esm/packages/react-reconciler/src/ReactFiberReconciler.js";
import { flushPendingEffects } from "../.react-esm/packages/react-reconciler/src/ReactFiberWorkLoop.js";
import { ConcurrentRoot } from "../.react-esm/packages/react-reconciler/src/ReactRootTags.js";
import {
  log as unstable_yieldValue,
  unstable_advanceTime,
  unstable_cancelCallback,
  unstable_clearLog,
  unstable_flushAllWithoutAsserting,
  unstable_flushExpired,
  unstable_flushNumberOfYields,
  unstable_flushUntilNextPaint,
  unstable_scheduleCallback,
} from "../.react-esm/packages/scheduler/src/forks/SchedulerMock.js";
import {
  createHostContainer,
  resetHostIdCounter,
} from "../host/ReactFiberConfig.formal.js";

export {
  ConcurrentRoot,
  createContainer,
  createHostContainer,
  createHydrationContainer,
  flushPendingEffects,
  flushSyncFromReconciler,
  flushSyncWork,
  isDevToolsPresent,
  React,
  resetHostIdCounter,
  unstable_advanceTime,
  unstable_cancelCallback,
  unstable_clearLog,
  unstable_flushAllWithoutAsserting,
  unstable_flushExpired,
  unstable_flushNumberOfYields,
  unstable_flushUntilNextPaint,
  unstable_scheduleCallback,
  unstable_yieldValue,
  updateContainer,
  updateContainerSync,
};

export * from "../.react-esm/packages/react-reconciler/src/ReactFiberLane.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactFiberFlags.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactWorkTags.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactTypeOfMode.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactFiberClassUpdateQueue.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactFiber.js";

const noopErrorHandler = () => {};

/**
 * Creates a real React Concurrent FiberRoot backed by our minimal in-memory HostConfig.
 */
export function createFormalRoot(): { container: any; root: any } {
  const container = createHostContainer();
  const root = createContainer(
    container,
    ConcurrentRoot,
    null,
    false,
    null,
    "",
    noopErrorHandler,
    noopErrorHandler,
    noopErrorHandler,
    null,
  );
  return { container, root };
}

/**
 * Creates a real React Hydration FiberRoot over a pre-populated server host container.
 */
export function createFormalHydrationRoot(
  initialChildren: any,
  serverContainer: any,
): { container: any; root: any } {
  const root = createHydrationContainer(
    initialChildren,
    null,
    serverContainer,
    ConcurrentRoot,
    null,
    false,
    null,
    "",
    noopErrorHandler,
    noopErrorHandler,
    noopErrorHandler,
    null,
  );
  return { container: serverContainer, root };
}
