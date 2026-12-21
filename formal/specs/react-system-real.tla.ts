/**
 * Top-Level Unified Real-React System Composition Spec
 *
 * Composes all core React subsystems simultaneously inside one live `ReactFiberReconciler`:
 *   - Non-commutative `useState` across `React.startTransition` (+1) and `flushSyncFromReconciler` (*2)
 *   - `React.createContext` + `React.memo` bailout piercing
 *   - `React.Suspense` + wakeable ping/retry
 *   - `React.useSyncExternalStore` + mid-render external store mutation (`StoreConsistency`)
 *   - `React.useLayoutEffect` + `React.useEffect` synced with committed state
 */

import { checkRealReconcilerSoundness } from "../lib/fiber-invariants.ts";
import {
  createExternalStore,
  createSuspendableResource,
  evaluateArithmeticOps,
  flushAllAndClear,
  flushSyncWork,
  mountFormalApp,
  NoLanes,
  React,
  runSyncUpdate,
  updateContainerSync,
  yieldOnceAndClear,
  yieldRenderMarker,
} from "../lib/reconciler-harness.ts";
import type { ArithmeticOp, HostContainer, RealFiberRoot, StateSetter } from "../lib/types.ts";

const INITIAL_COUNT = 1;
const SUSPENSE_READY_VALUE = 42;
const SUSPENSE_FALLBACK_VALUE = -1;
const MAX_OPS = 2;
const MAX_STEPS = 4;

const AppContext = React.createContext(INITIAL_COUNT);
const MemoCtxLeaf = React.memo(function CtxLeaf(): unknown {
  const value = React.useContext(AppContext);
  yieldRenderMarker("CtxLeaf");
  return React.createElement("span", { value });
});

const externalStore = createExternalStore(0);
const suspenseResource = createSuspendableResource(SUSPENSE_READY_VALUE);

function StoreLeaf(): unknown {
  const snapshot = React.useSyncExternalStore(externalStore.subscribe, externalStore.getValue);
  yieldRenderMarker("StoreLeaf");
  return React.createElement("em", { value: snapshot });
}

function SuspenseLeaf(): unknown {
  return React.createElement("b", { value: suspenseResource.read() });
}

let setCountFn: StateSetter<number> | null = null;
let layoutSeenVal: number = INITIAL_COUNT;
let passiveSeenVal: number = INITIAL_COUNT;
let ops: ArithmeticOp[] = [];
let suspendedOnce: boolean = false;
let yieldedOnce: boolean = false;
let tornCommitObserved: boolean = false;
let actionSteps: number = 0;

function UnifiedApp(): unknown {
  const [count, setCount] = React.useState(INITIAL_COUNT);
  setCountFn = setCount;

  React.useLayoutEffect(() => {
    layoutSeenVal = count;
  }, [count]);

  React.useEffect(() => {
    passiveSeenVal = count;
  }, [count]);

  yieldRenderMarker("UnifiedApp");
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
        { fallback: React.createElement("b", { value: SUSPENSE_FALLBACK_VALUE }) },
        React.createElement(SuspenseLeaf, null),
      ),
    ),
  );
}

const mounted = mountFormalApp(React.createElement(UnifiedApp, null), true);
let container: HostContainer = mounted.container;
let root: RealFiberRoot = mounted.root;

export function transitionAddWithContext(): void {
  if (actionSteps >= MAX_STEPS || ops.length >= MAX_OPS || setCountFn === null) {
    return;
  }
  const setCount = setCountFn;
  actionSteps += 1;
  ops.push("add");
  React.startTransition(() => {
    setCount((n) => n + 1);
  });
}

export function syncMulPreempt(): void {
  if (actionSteps >= MAX_STEPS || ops.length >= MAX_OPS || setCountFn === null) {
    return;
  }
  const setCount = setCountFn;
  actionSteps += 1;
  ops.push("mul");
  runSyncUpdate(() => {
    setCount((n) => n * 2);
  });
}

export function mutateStoreConcurrently(): void {
  if (actionSteps >= MAX_STEPS || externalStore.getValue() >= 1) {
    return;
  }
  actionSteps += 1;
  externalStore.increment();
}

export function triggerSuspense(): void {
  if (actionSteps >= MAX_STEPS || suspendedOnce || !suspenseResource.isReady()) {
    return;
  }
  actionSteps += 1;
  suspendedOnce = true;
  suspenseResource.suspendWithNextValue(SUSPENSE_READY_VALUE);
  updateContainerSync(React.createElement(UnifiedApp, null), root, null, null);
  flushSyncWork();
  flushAllAndClear();
}

export function resolveSuspense(): void {
  if (suspenseResource.isReady()) {
    return;
  }
  suspenseResource.resolveAndPing();
}

export function yieldMidRender(): void {
  if (actionSteps >= MAX_STEPS || root.pendingLanes === NoLanes || yieldedOnce) {
    return;
  }
  actionSteps += 1;
  yieldedOnce = true;
  yieldOnceAndClear();
}

export function flushAll(): void {
  if (root.pendingLanes === NoLanes && passiveSeenVal === layoutSeenVal) {
    return;
  }
  yieldedOnce = false;
  flushAllAndClear();
  const storeNode = container.children[0].children[1];
  if (storeNode.value !== externalStore.getValue()) {
    tornCommitObserved = true;
  }
}

// --- Cross-Subsystem Invariants ---

export function noLostUpdatesAndContextSyncedWhenIdle(): boolean {
  if (root.pendingLanes !== NoLanes || !suspenseResource.isReady()) {
    return true;
  }
  const divNode = container.children[0];
  const ctxNode = divNode.children[0];
  const expected = evaluateArithmeticOps(INITIAL_COUNT, ops);
  return divNode.value === expected && ctxNode.value === expected && layoutSeenVal === expected;
}

export function zeroExternalStoreTearing(): boolean {
  const storeNode = container.children[0].children[1];
  return !tornCommitObserved && (storeNode.value ?? 0) <= externalStore.getValue();
}

export function effectsCoherentWithCommittedTree(): boolean {
  return layoutSeenVal === container.children[0].value;
}

export function realHostDomAndFiberTreeCoherent(): boolean {
  return checkRealReconcilerSoundness(container, root);
}
