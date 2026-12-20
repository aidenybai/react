/**
 * Layer 5 Real-React Spec — Direct Formalization of `packages/react-reconciler/src/ReactFiberHydrationContext.js`
 * and `packages/react-reconciler/src/ReactFiberShellHydration.js`
 *
 * Executes React's ACTUAL `createHydrationContainer` + `ReactFiberHydrationContext.js`:
 *   1. Clean SSR Hydration: pre-populated server host DOM node (`id: 100`) is claimed in-place
 *      (`hydrated === true`, preserving exact server DOM identity without remount), followed
 *      by interactive client state update.
 *   2. Hydration Mismatch Recovery: pre-populated mismatched server DOM (`<span>` vs client `<div>`)
 *      triggers React's real mismatch fallback (`ForceClientRender`), cleanly replacing server DOM
 *      so Host DOM matches client Fiber tree 1:1.
 */

import {
  checkRealFiberTreeInvariants,
  checkRealHostTreeMatchesFiberTree,
  checkRealRootLaneInvariants,
} from "../lib/fiber-invariants.ts";
import {
  createFormalHydrationRoot,
  flushSyncFromReconciler,
  NoLanes,
  React,
  unstable_clearLog,
  unstable_flushAllWithoutAsserting,
  unstable_flushNumberOfYields,
} from "../lib/reconciler-harness.ts";

// --- 1. Clean SSR Hydration Root ---
const serverCleanNode: any = {
  kind: "element",
  id: 100,
  type: "div",
  value: 1,
  hidden: false,
  hydrated: false,
  children: [],
  firstChild: null,
  nextSibling: null,
};
const cleanServerContainer: any = {
  kind: "container",
  children: [serverCleanNode],
  firstChild: serverCleanNode,
};

let setCleanValFn: any = null;
function CleanHydrateApp(): any {
  const [v, setV] = React.useState(1);
  setCleanValFn = setV;
  return React.createElement("div", { value: v });
}

const cleanFormal = createFormalHydrationRoot(
  React.createElement(CleanHydrateApp, null),
  cleanServerContainer,
);
let cleanContainer: any = cleanFormal.container;
let cleanRoot: any = cleanFormal.root;
let cleanHydrated: boolean = false;
let cleanExpectedVal: number = 1;

// --- 2. Mismatch SSR Hydration Root (server rendered <span>, client expects <div>) ---
const serverMismatchNode: any = {
  kind: "element",
  id: 200,
  type: "span",
  value: 99,
  hidden: false,
  hydrated: false,
  children: [],
  firstChild: null,
  nextSibling: null,
};
const mismatchServerContainer: any = {
  kind: "container",
  children: [serverMismatchNode],
  firstChild: serverMismatchNode,
};

function MismatchHydrateApp(): any {
  return React.createElement("div", { value: 7 });
}

const mismatchFormal = createFormalHydrationRoot(
  React.createElement(MismatchHydrateApp, null),
  mismatchServerContainer,
);
let mismatchContainer: any = mismatchFormal.container;
let mismatchRoot: any = mismatchFormal.root;
let mismatchHydrated: boolean = false;

export function hydrateCleanRoot(): void {
  if (cleanHydrated) {
    return;
  }
  unstable_flushAllWithoutAsserting();
  unstable_clearLog();
  if (cleanRoot.pendingLanes === NoLanes) {
    cleanHydrated = true;
  }
}

export function stepYieldHydration(): void {
  if (cleanHydrated && mismatchHydrated) {
    return;
  }
  unstable_flushNumberOfYields(1);
  unstable_clearLog();
  if (cleanRoot.pendingLanes === NoLanes) {
    cleanHydrated = true;
  }
  if (mismatchRoot.pendingLanes === NoLanes) {
    mismatchHydrated = true;
  }
}

export function updateCleanAfterHydration(): void {
  if (!cleanHydrated || cleanExpectedVal >= 2 || setCleanValFn === null) {
    return;
  }
  cleanExpectedVal += 1;
  flushSyncFromReconciler(() => {
    setCleanValFn(cleanExpectedVal);
  });
  unstable_flushAllWithoutAsserting();
  unstable_clearLog();
}

export function hydrateMismatchRoot(): void {
  if (mismatchHydrated) {
    return;
  }
  unstable_flushAllWithoutAsserting();
  unstable_clearLog();
  if (mismatchRoot.pendingLanes === NoLanes) {
    mismatchHydrated = true;
  }
}

// --- Invariants Directly Checked Against Real ReactFiberHydrationContext.js ---

/**
 * Clean hydration claims the existing server DOM instance (id === 100) in place without remounting,
 * and subsequent client updates mutate that exact same claimed instance!
 */
export function cleanHydrationReusesServerInstance(): boolean {
  if (!cleanHydrated) {
    return cleanContainer.children.length === 1 && cleanContainer.children[0].id === 100;
  }
  return (
    cleanContainer.children.length === 1 &&
    cleanContainer.children[0] === serverCleanNode &&
    serverCleanNode.hydrated === true &&
    serverCleanNode.value === cleanExpectedVal
  );
}

/**
 * Mismatched hydration recovers via React's real ForceClientRender fallback:
 * replaces mismatched <span> with client-rendered <div>(7) matching the committed Fiber tree!
 */
export function mismatchRecoversToClientTree(): boolean {
  if (!mismatchHydrated) {
    return true;
  }
  return (
    mismatchContainer.children.length === 1 &&
    mismatchContainer.children[0].type === "div" &&
    mismatchContainer.children[0].value === 7 &&
    mismatchContainer.children[0] !== serverMismatchNode
  );
}

export function realHydrationFiberTreesSound(): boolean {
  const cleanOk =
    checkRealRootLaneInvariants(cleanRoot) &&
    checkRealFiberTreeInvariants(cleanRoot.current, cleanRoot) &&
    (!cleanHydrated || checkRealHostTreeMatchesFiberTree(cleanContainer, cleanRoot));
  const mismatchOk =
    checkRealRootLaneInvariants(mismatchRoot) &&
    checkRealFiberTreeInvariants(mismatchRoot.current, mismatchRoot) &&
    (!mismatchHydrated || checkRealHostTreeMatchesFiberTree(mismatchContainer, mismatchRoot));
  return cleanOk && mismatchOk;
}
