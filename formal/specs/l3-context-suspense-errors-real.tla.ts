/**
 * Layer 3 Real-React Spec — Direct Formalization of:
 *   - `packages/react-reconciler/src/ReactFiberNewContext.js` (Context + React.memo bailout piercing)
 *   - `packages/react-reconciler/src/ReactFiberSuspenseComponent.js` (Suspense + thenable ping/retry)
 *   - `packages/react-reconciler/src/ReactFiberOffscreenComponent.js` (`React.Activity` hiding & state preservation)
 *   - `packages/react-reconciler/src/ReactFiberThrow.js` + `ReactFiberUnwindWork.js` (Error Boundary capture & unwind)
 *
 * Executes React's ACTUAL implementations inside React's real reconciler!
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
  updateContainerSync,
} from "../lib/reconciler-harness.ts";

// 1. Real React Context + React.memo bailout wrapper
const ThemeContext = React.createContext(0);
const MemoConsumer = React.memo(function InnerConsumer(): any {
  const val = React.useContext(ThemeContext);
  return React.createElement("span", { value: val });
});

// 2. Real Suspense wakeable resource
let resourceReady: boolean = true;
let resourceValue: number = 10;
let pingCallbacks: Array<() => void> = [];
const pendingThenable = {
  then(resolve: () => void) {
    pingCallbacks.push(resolve);
  },
};

function AsyncChild(): any {
  if (!resourceReady) {
    throw pendingThenable;
  }
  return React.createElement("b", { value: resourceValue });
}

// 3. Real React.Activity stateful child + passive effect tracking
let setActivityCounterFn: any = null;
let activityEffectActive: boolean = false;
function ActivityChild(): any {
  const [n, setN] = React.useState(0);
  setActivityCounterFn = setN;
  React.useEffect(() => {
    activityEffectActive = true;
    return () => {
      activityEffectActive = false;
    };
  }, []);
  return React.createElement("em", { value: n });
}

// 4. Real Class Error Boundary (ReactFiberThrow + ReactFiberUnwindWork)
let shouldChildThrow: boolean = false;
function ThrowingChild(): any {
  if (shouldChildThrow) {
    // Throw a plain non-Error value to exercise React's full throwException -> unwindWork ->
    // getDerivedStateFromError path without triggering V8 Error.stack formatting in tla-ts.
    throw "boom";
  }
  return React.createElement("i", { value: 1 });
}

class ErrorBoundary extends React.Component<any, any> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): any {
    return { hasError: true };
  }
  render(): any {
    if (this.state.hasError) {
      return React.createElement("u", { value: -1 });
    }
    return this.props.children;
  }
}

let setThemeFn: any = null;
let setActModeFn: any = null;
let setErrTickFn: any = null;
let expectedTheme: number = 0;
let expectedActMode: string = "visible";
let expectedActCount: number = 0;
let actToggles: number = 0;
let errorTriggered: boolean = false;
let suspendedOnce: boolean = false;

function Layer3App(): any {
  const [theme, setTheme] = React.useState(0);
  const [actMode, setActMode] = React.useState("visible");
  const [errTick, setErrTick] = React.useState(0);
  setThemeFn = setTheme;
  setActModeFn = setActMode;
  setErrTickFn = setErrTick;

  return React.createElement(
    ThemeContext.Provider,
    { value: theme },
    React.createElement(MemoConsumer, null),
    React.createElement(
      React.Suspense,
      { fallback: React.createElement("b", { value: -9 }) },
      React.createElement(AsyncChild, null),
    ),
    React.createElement(
      React.Activity,
      { mode: actMode },
      React.createElement(ActivityChild, null),
    ),
    React.createElement(
      ErrorBoundary,
      { key: errTick },
      React.createElement(ThrowingChild, null),
    ),
  );
}

const formal = createFormalRoot();
let container: any = formal.container;
let root: any = formal.root;

updateContainerSync(React.createElement(Layer3App, null), root, null, null);
flushSyncWork();
unstable_flushAllWithoutAsserting();
unstable_clearLog();

export function bumpContextValue(): void {
  if (expectedTheme >= 1 || setThemeFn === null) {
    return;
  }
  expectedTheme += 1;
  flushSyncFromReconciler(() => {
    setThemeFn(expectedTheme);
  });
  unstable_flushAllWithoutAsserting();
  unstable_clearLog();
}

export function suspendViaResource(): void {
  if (suspendedOnce || !resourceReady || setThemeFn === null) {
    return;
  }
  suspendedOnce = true;
  resourceReady = false;
  resourceValue = 20;
  // Trigger a re-render of Suspense subtree while resource is pending -> commits fallback (-9)
  flushSyncFromReconciler(() => {
    setThemeFn((t: number) => t);
  });
  updateContainerSync(React.createElement(Layer3App, null), root, null, null);
  flushSyncWork();
  unstable_flushAllWithoutAsserting();
  unstable_clearLog();
}

export function resolveResourceAndPing(): void {
  if (resourceReady) {
    return;
  }
  resourceReady = true;
  const cbs = pingCallbacks.slice();
  pingCallbacks = [];
  for (let i = 0; i < cbs.length; i++) {
    cbs[i]();
  }
  unstable_flushAllWithoutAsserting();
  unstable_clearLog();
}

export function incrementActivityState(): void {
  if (expectedActCount >= 1 || setActivityCounterFn === null) {
    return;
  }
  expectedActCount += 1;
  flushSyncFromReconciler(() => {
    setActivityCounterFn((n: number) => n + 1);
  });
  unstable_flushAllWithoutAsserting();
  unstable_clearLog();
}

export function toggleActivityMode(): void {
  if (actToggles >= 2 || setActModeFn === null) {
    return;
  }
  actToggles += 1;
  expectedActMode = expectedActMode === "visible" ? "hidden" : "visible";
  flushSyncFromReconciler(() => {
    setActModeFn(expectedActMode);
  });
  unstable_flushAllWithoutAsserting();
  unstable_clearLog();
}

export function triggerChildError(): void {
  if (errorTriggered || setErrTickFn === null) {
    return;
  }
  errorTriggered = true;
  shouldChildThrow = true;
  flushSyncFromReconciler(() => {
    setErrTickFn((k: number) => k + 1);
  });
  unstable_flushAllWithoutAsserting();
  unstable_clearLog();
}

// --- Invariants Directly Checked Against Real React Context, Suspense, Activity & ErrorBoundary ---

export function contextPiercesMemoBailout(): boolean {
  // container.children[0] is MemoConsumer's <span>
  const span = container.children[0];
  return span.type === "span" && span.value === expectedTheme;
}

export function suspenseMatchesResourceState(): boolean {
  // container.children[1] is either fallback <b>(-9) or resolved AsyncChild <b>(resourceValue)
  if (!resourceReady) {
    // Fallback rendered
    return container.children[1].value === -9 || container.children[2]?.value === -9;
  }
  // When resolved and idle, AsyncChild's <b> MUST be visible with resourceValue
  if (root.pendingLanes === NoLanes) {
    for (let i = 0; i < container.children.length; i++) {
      if (container.children[i].type === "b" && !container.children[i].hidden) {
        return container.children[i].value === resourceValue;
      }
    }
    return false;
  }
  return true;
}

export function activityPreservesStateAndDetachesEffects(): boolean {
  // Find the <em> rendered by ActivityChild
  let emNode: any = null;
  for (let i = 0; i < container.children.length; i++) {
    if (container.children[i].type === "em") {
      emNode = container.children[i];
      break;
    }
  }
  if (emNode === null) {
    return false;
  }
  if (expectedActMode === "hidden") {
    return emNode.hidden === true && !activityEffectActive;
  }
  return emNode.hidden === false && emNode.value === expectedActCount && activityEffectActive;
}

export function errorBoundaryCatchesAndUnwindsCleanly(): boolean {
  const last = container.children[container.children.length - 1];
  if (errorTriggered) {
    return last.type === "u" && last.value === -1;
  }
  return last.type === "i" && last.value === 1;
}

export function realFiberTreeSound(): boolean {
  return (
    checkRealRootLaneInvariants(root) &&
    checkRealFiberTreeInvariants(root.current, root) &&
    checkRealHostTreeMatchesFiberTree(container, root)
  );
}
