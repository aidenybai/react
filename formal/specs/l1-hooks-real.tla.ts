/**
 * Layer 1 Real-React Spec — Direct Formalization of `packages/react-reconciler/src/ReactFiberHooks.js`
 *
 * Imports and executes React's ACTUAL Hook implementation inside React's REAL Fiber Reconciler:
 *   - React.useState (non-commutative Sync + Transition updates & eager bailout)
 *   - React.useDeferredValue (stale during urgent render, catches up in background)
 *   - React.useSyncExternalStore (pre-commit StoreConsistency tearing check under mid-render mutation)
 *
 * Verifies:
 *   - Non-commutative useState confluence (+1 Transition vs *2 Sync vs no-op eager bailout)
 *   - Zero useSyncExternalStore tearing even when store mutates mid-concurrent-render
 *   - useDeferredValue catches up once concurrent work completes
 *   - Real Fiber tree childLanes / return / alternate symmetry & Host DOM === Fiber tree
 */

import {
  checkRealFiberTreeInvariants,
  checkRealHostTreeMatchesFiberTree,
  checkRealRootLaneInvariants,
} from "../lib/fiber-invariants.ts";
import {
  createFormalRoot,
  flushSyncFromReconciler,
  flushSyncWork,
  NoLanes,
  React,
  unstable_clearLog,
  unstable_flushAllWithoutAsserting,
  unstable_flushNumberOfYields,
  unstable_yieldValue,
  updateContainerSync,
} from "../lib/reconciler-harness.ts";

// Real external store subscribed via React.useSyncExternalStore
let externalStoreVal: number = 0;
let storeListeners: Array<() => void> = [];
function subscribeStore(cb: () => void): () => void {
  storeListeners.push(cb);
  return () => {
    const idx = storeListeners.indexOf(cb);
    if (idx !== -1) storeListeners.splice(idx, 1);
  };
}
function getStoreSnapshot(): number {
  return externalStoreVal;
}

let setCountFn: any = null;
let setUrgentFn: any = null;
let tornCommitObserved: boolean = false;
let opsDispatched: string[] = []; // bounded to 2 non-commutative ops
let urgentDispatched: number = 0;
let yieldedOnce: boolean = false;

function StoreReader(): any {
  const snap = React.useSyncExternalStore(subscribeStore, getStoreSnapshot);
  unstable_yieldValue("StoreReader");
  return React.createElement("span", { value: snap });
}

function HooksApp(): any {
  const [count, setCount] = React.useState(1);
  const [urgent, setUrgent] = React.useState(0);
  const deferred = React.useDeferredValue(urgent);
  setCountFn = setCount;
  setUrgentFn = setUrgent;
  unstable_yieldValue("HooksApp");
  return React.createElement(
    "div",
    { value: count },
    React.createElement("p", { value: deferred }),
    React.createElement(StoreReader, null),
  );
}

const formal = createFormalRoot();
let container: any = formal.container;
let root: any = formal.root;

updateContainerSync(React.createElement(HooksApp, null), root, null, null);
flushSyncWork();
unstable_clearLog();

function evaluateOracle(): number {
  let v = 1;
  for (let i = 0; i < opsDispatched.length; i++) {
    if (opsDispatched[i] === "add") v = v + 1;
    else if (opsDispatched[i] === "mul") v = v * 2;
  }
  return v;
}

export function dispatchTransitionAdd(): void {
  if (opsDispatched.length >= 2 || setCountFn === null) {
    return;
  }
  opsDispatched.push("add");
  React.startTransition(() => {
    setCountFn((n: number) => n + 1);
  });
}

export function dispatchSyncMul(): void {
  if (opsDispatched.length >= 2 || setCountFn === null) {
    return;
  }
  opsDispatched.push("mul");
  flushSyncFromReconciler(() => {
    setCountFn((n: number) => n * 2);
  });
  unstable_clearLog();
}

export function dispatchEagerNoop(): void {
  if (opsDispatched.length >= 2 || setCountFn === null) {
    return;
  }
  opsDispatched.push("noop");
  setCountFn((n: number) => n);
}

export function updateUrgentForDeferred(): void {
  if (urgentDispatched >= 1 || setUrgentFn === null) {
    return;
  }
  urgentDispatched += 1;
  flushSyncFromReconciler(() => {
    setUrgentFn(1);
  });
  unstable_clearLog();
}

export function mutateExternalStore(): void {
  if (externalStoreVal >= 1) {
    return;
  }
  externalStoreVal += 1;
  for (let i = 0; i < storeListeners.length; i++) {
    storeListeners[i]();
  }
}

export function stepOneConcurrentYield(): void {
  if (root.pendingLanes === NoLanes || yieldedOnce) {
    return;
  }
  yieldedOnce = true;
  unstable_flushNumberOfYields(1);
  unstable_clearLog();
}

export function flushAllConcurrentWork(): void {
  if (root.pendingLanes === NoLanes) {
    return;
  }
  yieldedOnce = false;
  unstable_flushAllWithoutAsserting();
  unstable_clearLog();
  // Verify committed StoreReader host node matches live store immediately after commit
  const divNode = container.children[0];
  const storeNode = divNode.children[1];
  if (storeNode.value !== externalStoreVal) {
    tornCommitObserved = true;
  }
}

// --- Invariants Directly Checked Against Real ReactFiberHooks.js ---

export function useStateConfluenceWhenIdle(): boolean {
  if (root.pendingLanes !== NoLanes) {
    return true;
  }
  const divNode = container.children[0];
  return divNode.value === evaluateOracle();
}

export function deferredValueCatchesUpWhenIdle(): boolean {
  if (root.pendingLanes !== NoLanes) {
    return true;
  }
  const pNode = container.children[0].children[0];
  return pNode.value === urgentDispatched;
}

export function zeroExternalStoreTearing(): boolean {
  const storeNode = container.children[0].children[1];
  return !tornCommitObserved && storeNode.value <= externalStoreVal;
}

export function realFiberAndHostTreeSound(): boolean {
  return (
    checkRealRootLaneInvariants(root) &&
    checkRealFiberTreeInvariants(root.current, root) &&
    checkRealHostTreeMatchesFiberTree(container, root)
  );
}
