/**
 * Shared Real-React Reconciler Import Hub & Composable Test Drivers
 *
 * Directly re-exports React's actual reconciler, client, update-queue, and
 * deterministic scheduler modules, wired ONLY at `formal/host/ReactFiberConfig.formal.js`.
 */

import { isDevToolsPresent } from "../.react-esm/packages/react-reconciler/src/ReactFiberDevToolsHook.js";
import * as React from "../.react-esm/packages/react/src/ReactClient.js";
import {
  createContainer,
  createHydrationContainer,
  flushSyncFromReconciler,
  flushSyncWork,
  updateContainerSync,
} from "../.react-esm/packages/react-reconciler/src/ReactFiberReconciler.js";
import { ConcurrentRoot } from "../.react-esm/packages/react-reconciler/src/ReactRootTags.js";
import {
  log as yieldRenderMarker,
  unstable_clearLog,
  unstable_flushAllWithoutAsserting,
  unstable_flushNumberOfYields,
} from "../.react-esm/packages/scheduler/src/forks/SchedulerMock.js";
import { createHostContainer } from "../host/ReactFiberConfig.formal.js";
import type {
  ArithmeticOp,
  ExternalStore,
  HostContainer,
  HostElement,
  MountedRoot,
  RealFiberRoot,
  SuspendableResource,
} from "./types.ts";

// Retain evaluation of ReactFiberDevToolsHook before ReactFiberLane
void isDevToolsPresent;

export {
  flushSyncFromReconciler,
  flushSyncWork,
  React,
  unstable_clearLog,
  unstable_flushAllWithoutAsserting,
  unstable_flushNumberOfYields,
  updateContainerSync,
  yieldRenderMarker,
};

export * from "../.react-esm/packages/react-reconciler/src/ReactFiberLane.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactFiberFlags.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactWorkTags.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactTypeOfMode.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactFiberClassUpdateQueue.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactFiber.js";

const noopErrorHandler = (): void => {};

/**
 * Mounts a React element into a real Concurrent FiberRoot backed by our in-memory host tree.
 */
export function mountFormalApp(element: unknown, flushPassive: boolean = false): MountedRoot {
  const container: HostContainer = createHostContainer();
  const root: RealFiberRoot = createContainer(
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
  updateContainerSync(element, root, null, null);
  flushSyncWork();
  if (flushPassive) {
    unstable_flushAllWithoutAsserting();
  }
  unstable_clearLog();
  return { container, root };
}

/**
 * Creates a pre-populated server host node and Hydration FiberRoot for SSR hydration checks.
 */
export function createHydrationFixture(
  id: number,
  serverTag: string,
  serverValue: number,
  clientElement: unknown,
): { serverNode: HostElement; container: HostContainer; root: RealFiberRoot } {
  const serverNode: HostElement = {
    kind: "element",
    id,
    type: serverTag,
    value: serverValue,
    hidden: false,
    hydrated: false,
    children: [],
    firstChild: null,
    nextSibling: null,
  };
  const container: HostContainer = {
    kind: "container",
    children: [serverNode],
    firstChild: serverNode,
  };
  const root: RealFiberRoot = createHydrationContainer(
    clientElement,
    null,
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
  return { serverNode, container, root };
}

export function runSyncUpdate(fn: () => void, flushPassive: boolean = false): void {
  flushSyncFromReconciler(fn);
  if (flushPassive) {
    unstable_flushAllWithoutAsserting();
  }
  unstable_clearLog();
}

export function flushAllAndClear(): void {
  unstable_flushAllWithoutAsserting();
  unstable_clearLog();
}

export function yieldOnceAndClear(): void {
  unstable_flushNumberOfYields(1);
  unstable_clearLog();
}

/**
 * Reference oracle for non-commutative arithmetic updates (+1 / *2 / noop) in insertion order.
 */
export function evaluateArithmeticOps(initial: number, ops: ArithmeticOp[]): number {
  let value = initial;
  for (let i = 0; i < ops.length; i++) {
    if (ops[i] === "add") {
      value += 1;
    } else if (ops[i] === "mul") {
      value *= 2;
    }
  }
  return value;
}

/**
 * Shared external store helper for `React.useSyncExternalStore` tearing checks.
 */
export function createExternalStore(initialValue: number = 0): ExternalStore {
  let value = initialValue;
  const listeners: Array<() => void> = [];
  return {
    getValue: () => value,
    subscribe: (cb: () => void) => {
      listeners.push(cb);
      return () => {
        const idx = listeners.indexOf(cb);
        if (idx !== -1) {
          listeners.splice(idx, 1);
        }
      };
    },
    increment: () => {
      value += 1;
      for (let i = 0; i < listeners.length; i++) {
        listeners[i]();
      }
    },
  };
}

/**
 * Shared wakeable/thenable resource helper for `React.Suspense` ping & retry checks.
 */
export function createSuspendableResource(initialValue: number): SuspendableResource {
  let ready = true;
  let value = initialValue;
  let pings: Array<() => void> = [];
  const thenable = {
    then(resolve: () => void): void {
      pings.push(resolve);
    },
  };

  return {
    isReady: () => ready,
    getValue: () => value,
    read: () => {
      if (!ready) {
        throw thenable;
      }
      return value;
    },
    suspendWithNextValue: (nextValue: number) => {
      ready = false;
      value = nextValue;
    },
    resolveAndPing: () => {
      if (ready) {
        return;
      }
      ready = true;
      const callbacks = pings.slice();
      pings = [];
      for (let i = 0; i < callbacks.length; i++) {
        callbacks[i]();
      }
    },
  };
}
