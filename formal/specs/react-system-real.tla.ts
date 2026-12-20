/**
 * Top-Level Unified Real-React System Composition Spec
 *
 * Executes ALL core React subsystems simultaneously inside ONE live real `ReactFiberReconciler`
 * instance (`ReactClient.js` + `ReactFiberWorkLoop.js` + `ReactFiberLane.js` + `ReactFiberHooks.js`
 * + `ReactFiberNewContext.js` + `ReactFiberSuspenseComponent.js` + `ReactFiberCommitWork.js`
 * + `SchedulerMock.js` + `SchedulerMinHeap.js`):
 *   - Non-commutative `useState` across `React.startTransition` (+1) and `flushSyncFromReconciler` (*2)
 *   - `React.createContext` + `React.memo` bailout piercing
 *   - `React.Suspense` + real thrown wakeable + ping/retry
 *   - `React.useSyncExternalStore` + mid-concurrent-render store mutation (StoreConsistency guard)
 *   - `React.useLayoutEffect` + `React.useEffect` synced with committed state
 *
 * Verifies cross-subsystem invariants simultaneously on React's ACTUAL source code!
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

// Shared Context + React.memo consumer
const AppContext = React.createContext(1);
const MemoCtxLeaf = React.memo(function CtxLeaf(): any {
  const ctxVal = React.useContext(AppContext);
  unstable_yieldValue("CtxLeaf");
  return React.createElement("span", { value: ctxVal });
});

// Shared external store (useSyncExternalStore)
let storeVal: number = 0;
let listeners: Array<() => void> = [];
function subStore(cb: () => void): () => void {
  listeners.push(cb);
  return () => {
    const i = listeners.indexOf(cb);
    if (i !== -1) listeners.splice(i, 1);
  };
}
function snapStore(): number {
  return storeVal;
}

function StoreLeaf(): any {
  const s = React.useSyncExternalStore(subStore, snapStore);
  unstable_yieldValue("StoreLeaf");
  return React.createElement("em", { value: s });
}

// Shared Suspense resource
let resReady: boolean = true;
let resPings: Array<() => void> = [];
const resThenable = {
  then(r: () => void) {
    resPings.push(r);
  },
};

function SuspenseLeaf(): any {
  if (!resReady) {
    throw resThenable;
  }
  return React.createElement("b", { value: 42 });
}

let setCountFn: any = null;
let layoutSeenVal: number = 1;
let passiveSeenVal: number = 1;
let ops: string[] = []; // bounded to 2 non-commutative ops
let suspendedOnce: boolean = false;
let yieldedOnce: boolean = false;
let tornCommitObserved: boolean = false;
let actionSteps: number = 0;

function UnifiedApp(): any {
  const [count, setCount] = React.useState(1);
  setCountFn = setCount;

  React.useLayoutEffect(() => {
    layoutSeenVal = count;
  }, [count]);

  React.useEffect(() => {
    passiveSeenVal = count;
  }, [count]);

  unstable_yieldValue("UnifiedApp");
  return React.createElement(
    AppContext.Provider,
    { value: count },
    React.createElement(
      "div",
      { value: count },
      React.createElement(MemoCtxLeaf, null),
      React.createElement(StoreLeaf, null),
      React.createElement(
        React.Suspense,
        { fallback: React.createElement("b", { value: -1 }) },
        React.createElement(SuspenseLeaf, null),
      ),
    ),
  );
}

const formal = createFormalRoot();
let container: any = formal.container;
let root: any = formal.root;

updateContainerSync(React.createElement(UnifiedApp, null), root, null, null);
flushSyncWork();
unstable_flushAllWithoutAsserting();
unstable_clearLog();

function expectedCount(): number {
  let v = 1;
  for (let i = 0; i < ops.length; i++) {
    if (ops[i] === "add") v = v + 1;
    else v = v * 2;
  }
  return v;
}

export function transitionAddWithContext(): void {
  if (actionSteps >= 4 || ops.length >= 2 || setCountFn === null) {
    return;
  }
  actionSteps += 1;
  ops.push("add");
  React.startTransition(() => {
    setCountFn((n: number) => n + 1);
  });
}

export function syncMulPreempt(): void {
  if (actionSteps >= 4 || ops.length >= 2 || setCountFn === null) {
    return;
  }
  actionSteps += 1;
  ops.push("mul");
  flushSyncFromReconciler(() => {
    setCountFn((n: number) => n * 2);
  });
  unstable_clearLog();
}

export function mutateStoreConcurrently(): void {
  if (actionSteps >= 4 || storeVal >= 1) {
    return;
  }
  actionSteps += 1;
  storeVal += 1;
  for (let i = 0; i < listeners.length; i++) {
    listeners[i]();
  }
}

export function triggerSuspense(): void {
  if (actionSteps >= 4 || suspendedOnce || !resReady) {
    return;
  }
  actionSteps += 1;
  suspendedOnce = true;
  resReady = false;
  updateContainerSync(React.createElement(UnifiedApp, null), root, null, null);
  flushSyncWork();
  unstable_clearLog();
}

export function resolveSuspense(): void {
  if (resReady) {
    return;
  }
  resReady = true;
  const cbs = resPings.slice();
  resPings = [];
  for (let i = 0; i < cbs.length; i++) {
    cbs[i]();
  }
}

export function yieldMidRender(): void {
  if (actionSteps >= 4 || root.pendingLanes === NoLanes || yieldedOnce) {
    return;
  }
  actionSteps += 1;
  yieldedOnce = true;
  unstable_flushNumberOfYields(1);
  unstable_clearLog();
}

export function flushAll(): void {
  if (root.pendingLanes === NoLanes && passiveSeenVal === layoutSeenVal) {
    return;
  }
  yieldedOnce = false;
  unstable_flushAllWithoutAsserting();
  unstable_clearLog();
  const storeNode = container.children[0].children[1];
  if (storeNode.value !== storeVal) {
    tornCommitObserved = true;
  }
}

// --- Cross-Subsystem Invariants on Real React ---

export function noLostUpdatesAndContextSyncedWhenIdle(): boolean {
  if (root.pendingLanes !== NoLanes || !resReady) {
    return true;
  }
  const divNode = container.children[0];
  const ctxNode = divNode.children[0];
  const exp = expectedCount();
  return divNode.value === exp && ctxNode.value === exp && layoutSeenVal === exp;
}

export function zeroExternalStoreTearing(): boolean {
  const storeNode = container.children[0].children[1];
  return !tornCommitObserved && storeNode.value <= storeVal;
}

export function effectsCoherentWithCommittedTree(): boolean {
  const divNode = container.children[0];
  // Layout effect is ALWAYS synchronously consistent with committed DOM
  if (layoutSeenVal !== divNode.value) {
    return false;
  }
  return true;
}

export function realHostDomAndFiberTreeCoherent(): boolean {
  return (
    checkRealRootLaneInvariants(root) &&
    checkRealFiberTreeInvariants(root.current, root) &&
    checkRealHostTreeMatchesFiberTree(container, root)
  );
}
