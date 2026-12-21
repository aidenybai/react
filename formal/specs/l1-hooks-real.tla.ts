/**
 * Layer 1 Real-React Spec — Direct Formalization of `packages/react-reconciler/src/ReactFiberHooks.js`
 *
 * Exercises React's actual Hook implementation inside a real FiberRoot:
 *   - `useState` non-commutative Transition/Sync rebasing & eager bailout
 *   - `useDeferredValue` background catch-up
 *   - `useSyncExternalStore` pre-commit `StoreConsistency` tearing check
 */

import { checkRealReconcilerSoundness } from "../lib/fiber-invariants.ts";
import {
  createExternalStore,
  evaluateArithmeticOps,
  flushAllAndClear,
  mountFormalApp,
  NoLanes,
  React,
  runSyncUpdate,
  yieldOnceAndClear,
  yieldRenderMarker,
} from "../lib/reconciler-harness.ts";
import type { ArithmeticOp, HostContainer, RealFiberRoot, StateSetter } from "../lib/types.ts";

const INITIAL_COUNT = 1;
const MAX_OPS = 2;

const externalStore = createExternalStore(0);

let setCountFn: StateSetter<number> | null = null;
let setUrgentFn: StateSetter<number> | null = null;
let opsDispatched: ArithmeticOp[] = [];
let urgentDispatched: number = 0;
let yieldedOnce: boolean = false;
let tornCommitObserved: boolean = false;

function StoreReader(): unknown {
  const snapshot = React.useSyncExternalStore(externalStore.subscribe, externalStore.getValue);
  yieldRenderMarker("StoreReader");
  return React.createElement("span", { value: snapshot });
}

function HooksApp(): unknown {
  const [count, setCount] = React.useState(INITIAL_COUNT);
  const [urgent, setUrgent] = React.useState(0);
  const deferred = React.useDeferredValue(urgent);
  setCountFn = setCount;
  setUrgentFn = setUrgent;
  yieldRenderMarker("HooksApp");
  return React.createElement(
    "div",
    { value: count },
    React.createElement("p", { value: deferred }),
    React.createElement(StoreReader, null),
  );
}

const mounted = mountFormalApp(React.createElement(HooksApp, null));
let container: HostContainer = mounted.container;
let root: RealFiberRoot = mounted.root;

export function dispatchTransitionAdd(): void {
  if (opsDispatched.length >= MAX_OPS || setCountFn === null) {
    return;
  }
  const setCount = setCountFn;
  opsDispatched.push("add");
  React.startTransition(() => {
    setCount((n) => n + 1);
  });
}

export function dispatchSyncMul(): void {
  if (opsDispatched.length >= MAX_OPS || setCountFn === null) {
    return;
  }
  const setCount = setCountFn;
  opsDispatched.push("mul");
  runSyncUpdate(() => {
    setCount((n) => n * 2);
  });
}

export function dispatchEagerNoop(): void {
  if (opsDispatched.length >= MAX_OPS || setCountFn === null) {
    return;
  }
  opsDispatched.push("noop");
  setCountFn((n) => n);
}

export function updateUrgentForDeferred(): void {
  if (urgentDispatched >= 1 || setUrgentFn === null) {
    return;
  }
  const setUrgent = setUrgentFn;
  urgentDispatched += 1;
  runSyncUpdate(() => {
    setUrgent(1);
  });
}

export function mutateExternalStore(): void {
  if (externalStore.getValue() < 1) {
    externalStore.increment();
  }
}

export function stepOneConcurrentYield(): void {
  if (root.pendingLanes === NoLanes || yieldedOnce) {
    return;
  }
  yieldedOnce = true;
  yieldOnceAndClear();
}

export function flushAllConcurrentWork(): void {
  if (root.pendingLanes === NoLanes) {
    return;
  }
  yieldedOnce = false;
  flushAllAndClear();
  const storeNode = container.children[0].children[1];
  if (storeNode.value !== externalStore.getValue()) {
    tornCommitObserved = true;
  }
}

// --- Invariants ---

export function useStateConfluenceWhenIdle(): boolean {
  if (root.pendingLanes !== NoLanes) {
    return true;
  }
  return container.children[0].value === evaluateArithmeticOps(INITIAL_COUNT, opsDispatched);
}

export function deferredValueCatchesUpWhenIdle(): boolean {
  if (root.pendingLanes !== NoLanes) {
    return true;
  }
  return container.children[0].children[0].value === urgentDispatched;
}

export function zeroExternalStoreTearing(): boolean {
  const storeNode = container.children[0].children[1];
  return !tornCommitObserved && (storeNode.value ?? 0) <= externalStore.getValue();
}

export function realFiberAndHostTreeSound(): boolean {
  return checkRealReconcilerSoundness(container, root);
}
