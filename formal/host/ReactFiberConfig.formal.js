/**
 * Minimal Official Renderer Host Config Boundary (`ReactFiberConfig.js`)
 *
 * Implements ONLY the host DOM and hydration boundary contract expected by
 * `packages/react-reconciler`. Contains zero reconciler logic — all Fiber,
 * Lane, Hook, Context, Suspense, Error Boundary, Hydration, and Commit logic
 * executes directly from React's real source files.
 */

export * from "../.react-esm/packages/react-reconciler/src/ReactFiberConfigWithNoPersistence.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactFiberConfigWithNoResources.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactFiberConfigWithNoSingletons.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactFiberConfigWithNoScopes.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactFiberConfigWithNoTestSelectors.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactFiberConfigWithNoViewTransition.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactFiberConfigWithNoMicrotasks.js";

const NO_EVENT_PRIORITY = 0;
const DEFAULT_EVENT_PRIORITY = 0b0000000000000000000000000100000;
const NO_CONTEXT = {};

const noop = () => {};
const returnFalse = () => false;
const returnTrue = () => true;
const returnNull = () => null;

export const rendererVersion = "formal-0.0.1";
export const rendererPackageName = "react-formal-host";
export const extraDevToolsConfig = null;
export const isPrimaryRenderer = true;
export const warnsIfNotActing = false;
export const supportsMutation = true;
export const supportsHydration = true;
export const noTimeout = -1;

let nextTimeoutId = 1;
export function scheduleTimeout() {
  return nextTimeoutId++;
}
export const cancelTimeout = noop;

export const NotPendingTransition = null;
export const HostTransitionContext = {
  $$typeof: Symbol.for("react.context"),
  _currentValue: NotPendingTransition,
  _currentValue2: NotPendingTransition,
  _threadCount: 0,
  Provider: null,
  Consumer: null,
};

let currentUpdatePriority = NO_EVENT_PRIORITY;
export function setCurrentUpdatePriority(priority) {
  currentUpdatePriority = priority;
}
export function getCurrentUpdatePriority() {
  return currentUpdatePriority;
}
export function resolveUpdatePriority() {
  return currentUpdatePriority !== NO_EVENT_PRIORITY
    ? currentUpdatePriority
    : DEFAULT_EVENT_PRIORITY;
}

export const trackSchedulerEvent = noop;
export const resolveEventType = returnNull;
export const resolveEventTimeStamp = () => -1.1;
export const shouldAttemptEagerTransition = returnFalse;
export const requestPostPaintCallback = noop;
export const maySuspendCommit = returnFalse;
export const maySuspendCommitOnUpdate = returnFalse;
export const maySuspendCommitInSyncRender = returnFalse;
export const preloadInstance = returnTrue;
export const startSuspendingCommit = noop;
export const suspendInstance = noop;
export const suspendOnActiveViewTransition = noop;
export const waitForCommitToBeReady = returnNull;
export const getSuspendedCommitReason = returnNull;
export const resetFormInstance = noop;
export const bindToConsole = (_methodName, args) => () => args;

export const getRootHostContext = () => NO_CONTEXT;
export const getChildHostContext = (parentContext) => parentContext;
export const getPublicInstance = (instance) => instance;
export const prepareForCommit = returnNull;
export const resetAfterCommit = noop;
export const preparePortalMount = noop;
export const getInstanceFromNode = returnNull;
export const beforeActiveInstanceBlur = noop;
export const afterActiveInstanceBlur = noop;
export const detachDeletedInstance = noop;

// --- In-Memory Host DOM Tree (Mutation Mode) ---

let nextHostId = 1;

export function createHostContainer() {
  return { kind: "container", children: [] };
}

export function createInstance(type, props) {
  return {
    kind: "element",
    id: nextHostId++,
    type,
    value: props && props.value !== undefined ? props.value : null,
    hidden: false,
    children: [],
  };
}

export function createTextInstance(text) {
  return {
    kind: "text",
    id: nextHostId++,
    text,
    hidden: false,
  };
}

export function cloneMutableInstance(instance, keepChildren) {
  return { ...instance, children: keepChildren ? instance.children.slice() : [] };
}

export function cloneMutableTextInstance(textInstance) {
  return { ...textInstance };
}

export function appendInitialChild(parent, child) {
  parent.children.push(child);
}

export const finalizeInitialChildren = returnFalse;

export function shouldSetTextContent(_type, props) {
  return typeof props.children === "string" || typeof props.children === "number";
}

export function appendChild(parent, child) {
  const idx = parent.children.indexOf(child);
  if (idx !== -1) {
    parent.children.splice(idx, 1);
  }
  parent.children.push(child);
}
export const appendChildToContainer = appendChild;

export function insertBefore(parent, child, beforeChild) {
  const existing = parent.children.indexOf(child);
  if (existing !== -1) {
    parent.children.splice(existing, 1);
  }
  const idx = parent.children.indexOf(beforeChild);
  if (idx !== -1) {
    parent.children.splice(idx, 0, child);
  } else {
    parent.children.push(child);
  }
}
export const insertInContainerBefore = insertBefore;

export function removeChild(parent, child) {
  const idx = parent.children.indexOf(child);
  if (idx !== -1) {
    parent.children.splice(idx, 1);
  }
}
export const removeChildFromContainer = removeChild;

export function commitUpdate(instance, _type, _oldProps, newProps) {
  instance.value = newProps && newProps.value !== undefined ? newProps.value : null;
}

export const commitMount = noop;

export function commitTextUpdate(textInstance, _oldText, newText) {
  textInstance.text = newText;
}

export function resetTextContent(instance) {
  instance.value = null;
}

export function hideInstance(instance) {
  instance.hidden = true;
}
export const hideTextInstance = hideInstance;

export function unhideInstance(instance, props) {
  instance.hidden = false;
  if (props && props.value !== undefined) {
    instance.value = props.value;
  }
}

export function unhideTextInstance(textInstance, text) {
  textInstance.hidden = false;
  textInstance.text = text;
}

export function clearContainer(container) {
  container.children = [];
}

export const createFragmentInstance = returnNull;
export const updateFragmentInstanceFiber = noop;
export const commitNewChildToFragmentInstance = noop;
export const deleteChildFromFragmentInstance = noop;
export const getCurrentGestureOffset = () => 0;

// --- In-Memory Hydration Host Boundary (`ReactFiberHydrationContext.js`) ---

const getFirstChild = (node) => node.firstChild ?? null;
const getNextSibling = (node) => node.nextSibling ?? null;

export const isSuspenseInstancePending = (inst) =>
  inst.kind === "suspense" && inst.state === "pending";
export const isSuspenseInstanceFallback = (inst) =>
  inst.kind === "suspense" && inst.state === "fallback";
export const getSuspenseInstanceFallbackErrorDetails = () => ({ digest: undefined });
export function registerSuspenseInstanceRetry(inst, callback) {
  inst.retry = callback;
}
export const canHydrateFormStateMarker = returnFalse;
export const isFormStateMarkerMatching = returnFalse;

export const getNextHydratableSibling = getNextSibling;
export const getNextHydratableSiblingAfterSingleton = getNextSibling;
export const getNextHydratableInstanceAfterActivityInstance = getNextSibling;
export const getNextHydratableInstanceAfterSuspenseInstance = getNextSibling;

export const getFirstHydratableChild = getFirstChild;
export const getFirstHydratableChildWithinContainer = getFirstChild;
export const getFirstHydratableChildWithinActivityInstance = getFirstChild;
export const getFirstHydratableChildWithinSuspenseInstance = getFirstChild;
export const getFirstHydratableChildWithinSingleton = getFirstChild;

export const canHydrateInstance = (inst, type) =>
  inst.kind === "element" && inst.type === type ? inst : null;
export const canHydrateTextInstance = (inst, text) =>
  text !== "" && inst.kind === "text" ? inst : null;
export const canHydrateActivityInstance = (inst) =>
  inst.kind === "activity" ? inst : null;
export const canHydrateSuspenseInstance = (inst) =>
  inst.kind === "suspense" ? inst : null;

export function hydrateInstance(instance, _type, props) {
  instance.hydrated = true;
  if (props && props.value !== undefined) {
    instance.value = props.value;
  }
  return true;
}

export function hydrateTextInstance(textInstance, text) {
  textInstance.hydrated = true;
  return textInstance.text !== text;
}

export function hydrateActivityInstance(inst) {
  inst.hydrated = true;
}
export const hydrateSuspenseInstance = hydrateActivityInstance;

export const commitHydratedInstance = noop;
export const commitHydratedContainer = noop;
export const commitHydratedActivityInstance = noop;
export const commitHydratedSuspenseInstance = noop;
export const finalizeHydratedChildren = returnFalse;
export const flushHydrationEvents = noop;
export const clearActivityBoundary = noop;
export const clearSuspenseBoundary = noop;
export const clearActivityBoundaryFromContainer = noop;
export const clearSuspenseBoundaryFromContainer = noop;
export const hideDehydratedBoundary = hideInstance;
export function unhideDehydratedBoundary(inst) {
  inst.hidden = false;
}
export const shouldDeleteUnhydratedTailInstances = returnTrue;
export const diffHydratedPropsForDevWarnings = returnNull;
export const diffHydratedTextForDevWarnings = returnNull;
export const describeHydratableInstanceForDevWarnings = () => "";
export const validateHydratableInstance = noop;
export const validateHydratableTextInstance = noop;
