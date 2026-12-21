/**
 * Layer 3 Real-React Spec — Direct Formalization of:
 *   - `ReactFiberNewContext.js` (Context propagation piercing `React.memo`)
 *   - `ReactFiberSuspenseComponent.js` (Suspense + wakeable ping/retry)
 *   - `ReactFiberOffscreenComponent.js` (`React.Activity` hiding, state & effect lifecycle)
 *   - `ReactFiberThrow.js` + `ReactFiberUnwindWork.js` (Error Boundary capture & unwind)
 */

import { checkRealReconcilerSoundness } from "../lib/fiber-invariants.ts";
import {
  createSuspendableResource,
  flushAllAndClear,
  flushSyncWork,
  mountFormalApp,
  NoLanes,
  React,
  runSyncUpdate,
  updateContainerSync,
} from "../lib/reconciler-harness.ts";
import type { HostContainer, HostElement, RealFiberRoot, StateSetter } from "../lib/types.ts";

const INITIAL_DATA = 10;
const UPDATED_DATA = 20;
const SUSPENSE_FALLBACK_VALUE = -9;
const ERROR_FALLBACK_VALUE = -1;
const HEALTHY_CHILD_VALUE = 1;
const MAX_ACTIVITY_TOGGLES = 2;

const ThemeContext = React.createContext(0);
const MemoConsumer = React.memo(function InnerConsumer(): unknown {
  const value = React.useContext(ThemeContext);
  return React.createElement("span", { value });
});

const resource = createSuspendableResource(INITIAL_DATA);

function AsyncChild(): unknown {
  return React.createElement("b", { value: resource.read() });
}

let setActivityCounterFn: StateSetter<number> | null = null;
let activityEffectActive: boolean = false;

function ActivityChild(): unknown {
  const [count, setCount] = React.useState(0);
  setActivityCounterFn = setCount;
  React.useEffect(() => {
    activityEffectActive = true;
    return () => {
      activityEffectActive = false;
    };
  }, []);
  return React.createElement("em", { value: count });
}

let shouldChildThrow: boolean = false;

function ThrowingChild(): unknown {
  if (shouldChildThrow) {
    throw "boom";
  }
  return React.createElement("i", { value: HEALTHY_CHILD_VALUE });
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ErrorBoundary extends React.Component<{ children?: unknown }, ErrorBoundaryState> {
  constructor(props: { children?: unknown }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }
  render(): unknown {
    if (this.state.hasError) {
      return React.createElement("u", { value: ERROR_FALLBACK_VALUE });
    }
    return this.props.children;
  }
}

let setThemeFn: StateSetter<number> | null = null;
let setActModeFn: StateSetter<string> | null = null;
let setErrTickFn: StateSetter<number> | null = null;
let expectedTheme: number = 0;
let expectedActMode: string = "visible";
let expectedActCount: number = 0;
let actToggles: number = 0;
let errorTriggered: boolean = false;
let suspendedOnce: boolean = false;

function Layer3App(): unknown {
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
      { fallback: React.createElement("b", { value: SUSPENSE_FALLBACK_VALUE }) },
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

const mounted = mountFormalApp(React.createElement(Layer3App, null), true);
let container: HostContainer = mounted.container;
let root: RealFiberRoot = mounted.root;

function findChildByTag(tag: string): HostElement | null {
  for (let i = 0; i < container.children.length; i++) {
    if (container.children[i].type === tag) {
      return container.children[i];
    }
  }
  return null;
}

export function bumpContextValue(): void {
  if (expectedTheme >= 1 || setThemeFn === null) {
    return;
  }
  const setTheme = setThemeFn;
  expectedTheme += 1;
  runSyncUpdate(() => setTheme(expectedTheme), true);
}

export function suspendViaResource(): void {
  if (suspendedOnce || !resource.isReady()) {
    return;
  }
  suspendedOnce = true;
  resource.suspendWithNextValue(UPDATED_DATA);
  updateContainerSync(React.createElement(Layer3App, null), root, null, null);
  flushSyncWork();
  flushAllAndClear();
}

export function resolveResourceAndPing(): void {
  if (resource.isReady()) {
    return;
  }
  resource.resolveAndPing();
  flushAllAndClear();
}

export function incrementActivityState(): void {
  if (expectedActCount >= 1 || setActivityCounterFn === null) {
    return;
  }
  const setCount = setActivityCounterFn;
  expectedActCount += 1;
  runSyncUpdate(() => setCount((n) => n + 1), true);
}

export function toggleActivityMode(): void {
  if (actToggles >= MAX_ACTIVITY_TOGGLES || setActModeFn === null) {
    return;
  }
  const setMode = setActModeFn;
  actToggles += 1;
  expectedActMode = expectedActMode === "visible" ? "hidden" : "visible";
  runSyncUpdate(() => setMode(expectedActMode), true);
}

export function triggerChildError(): void {
  if (errorTriggered || setErrTickFn === null) {
    return;
  }
  const setTick = setErrTickFn;
  errorTriggered = true;
  shouldChildThrow = true;
  runSyncUpdate(() => setTick((k) => k + 1), true);
}

// --- Invariants ---

export function contextPiercesMemoBailout(): boolean {
  const span = container.children[0];
  return span.type === "span" && span.value === expectedTheme;
}

export function suspenseMatchesResourceState(): boolean {
  if (!resource.isReady()) {
    return (
      container.children[1]?.value === SUSPENSE_FALLBACK_VALUE ||
      container.children[2]?.value === SUSPENSE_FALLBACK_VALUE
    );
  }
  if (root.pendingLanes === NoLanes) {
    for (let i = 0; i < container.children.length; i++) {
      const node = container.children[i];
      if (node.type === "b" && !node.hidden) {
        return node.value === resource.getValue();
      }
    }
    return false;
  }
  return true;
}

export function activityPreservesStateAndDetachesEffects(): boolean {
  const emNode = findChildByTag("em");
  if (emNode === null) {
    return false;
  }
  if (expectedActMode === "hidden") {
    return emNode.hidden && !activityEffectActive;
  }
  return !emNode.hidden && emNode.value === expectedActCount && activityEffectActive;
}

export function errorBoundaryCatchesAndUnwindsCleanly(): boolean {
  const last = container.children[container.children.length - 1];
  return errorTriggered
    ? last.type === "u" && last.value === ERROR_FALLBACK_VALUE
    : last.type === "i" && last.value === HEALTHY_CHILD_VALUE;
}

export function realFiberTreeSound(): boolean {
  return checkRealReconcilerSoundness(container, root);
}
