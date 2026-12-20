/**
 * Minimal Official Renderer Host Config Boundary for Formalizing React Reconciler
 *
 * Implements ONLY the host/DOM boundary contract defined by
 * `packages/react-reconciler/src/ReactFiberConfig.js` (analogous to ReactNoop).
 * Contains ZERO React reconciler logic — all Fiber, Lane, Hook, Context,
 * Suspense, Error Boundary, Hydration, and Commit logic runs directly from
 * React's real source files in `packages/react-reconciler/src/`.
 */

export * from "../.react-esm/packages/react-reconciler/src/ReactFiberConfigWithNoPersistence.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactFiberConfigWithNoResources.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactFiberConfigWithNoSingletons.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactFiberConfigWithNoScopes.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactFiberConfigWithNoTestSelectors.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactFiberConfigWithNoViewTransition.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactFiberConfigWithNoMicrotasks.js";

const NoEventPriority = 0;
const DefaultEventPriority = 0b0000000000000000000000000100000;

export const rendererVersion = "formal-0.0.1";
export const rendererPackageName = "react-formal-host";
export const extraDevToolsConfig = null;

export const isPrimaryRenderer = true;
export const warnsIfNotActing = false;
export const supportsMutation = true;
export const supportsHydration = true;

export const noTimeout = -1;
let nextTimeoutId = 1;
export function scheduleTimeout(_fn, _delay) {
  const id = nextTimeoutId;
  nextTimeoutId += 1;
  return id;
}
export function cancelTimeout(_id) {}

export const NotPendingTransition = null;
export const HostTransitionContext = {
  $$typeof: Symbol.for("react.context"),
  _currentValue: NotPendingTransition,
  _currentValue2: NotPendingTransition,
  _threadCount: 0,
  Provider: null,
  Consumer: null,
};

let currentUpdatePriority = NoEventPriority;
export function setCurrentUpdatePriority(newPriority) {
  currentUpdatePriority = newPriority;
}
export function getCurrentUpdatePriority() {
  return currentUpdatePriority;
}
export function resolveUpdatePriority() {
  if (currentUpdatePriority !== NoEventPriority) {
    return currentUpdatePriority;
  }
  return DefaultEventPriority;
}

export function trackSchedulerEvent() {}
export function resolveEventType() {
  return null;
}
export function resolveEventTimeStamp() {
  return -1.1;
}
export function shouldAttemptEagerTransition() {
  return false;
}
export function requestPostPaintCallback(_cb) {}
export function maySuspendCommit(_type, _props) {
  return false;
}
export function maySuspendCommitOnUpdate(_type, _oldProps, _newProps) {
  return false;
}
export function maySuspendCommitInSyncRender(_type, _props) {
  return false;
}
export function preloadInstance(_type, _props) {
  return true;
}
export function startSuspendingCommit() {}
export function suspendInstance(_type, _props) {}
export function suspendOnActiveViewTransition(_container) {}
export function waitForCommitToBeReady() {
  return null;
}
export function getSuspendedCommitReason() {
  return null;
}
export function resetFormInstance(_form) {}
export function bindToConsole(_methodName, args) {
  return () => args;
}

const NO_CONTEXT = {};
export function getRootHostContext(_rootContainerInstance) {
  return NO_CONTEXT;
}
export function getChildHostContext(parentHostContext, _type) {
  return parentHostContext;
}
export function getPublicInstance(instance) {
  return instance;
}
export function prepareForCommit(_containerInfo) {
  return null;
}
export function resetAfterCommit(_containerInfo) {}
export function preparePortalMount(_containerInfo) {}
export function getInstanceFromNode(_node) {
  return null;
}
export function beforeActiveInstanceBlur(_internalInstanceHandle) {}
export function afterActiveInstanceBlur() {}
export function detachDeletedInstance(_instance) {}

// --- In-memory Host DOM Tree (Mutation mode) ---

let nextHostId = 1;
export function resetHostIdCounter() {
  nextHostId = 1;
}

export function createHostContainer() {
  return { kind: "container", children: [] };
}

export function createInstance(type, props, _rootContainer, _hostContext, _internalHandle) {
  const id = nextHostId;
  nextHostId += 1;
  return {
    kind: "element",
    id,
    type,
    value: props && props.value !== undefined ? props.value : null,
    hidden: false,
    children: [],
  };
}

export function createTextInstance(text, _rootContainer, _hostContext, _internalHandle) {
  const id = nextHostId;
  nextHostId += 1;
  return {
    kind: "text",
    id,
    text,
    hidden: false,
  };
}

export function cloneMutableInstance(instance, keepChildren) {
  return {
    ...instance,
    children: keepChildren ? instance.children.slice() : [],
  };
}

export function cloneMutableTextInstance(textInstance) {
  return { ...textInstance };
}

export function appendInitialChild(parentInstance, child) {
  parentInstance.children.push(child);
}

export function finalizeInitialChildren(_instance, _type, _props, _hostContext) {
  return false;
}

export function shouldSetTextContent(_type, props) {
  return (
    typeof props.children === "string" || typeof props.children === "number"
  );
}

export function appendChild(parentInstance, child) {
  const idx = parentInstance.children.indexOf(child);
  if (idx !== -1) {
    parentInstance.children.splice(idx, 1);
  }
  parentInstance.children.push(child);
}

export function appendChildToContainer(container, child) {
  appendChild(container, child);
}

export function insertBefore(parentInstance, child, beforeChild) {
  const existing = parentInstance.children.indexOf(child);
  if (existing !== -1) {
    parentInstance.children.splice(existing, 1);
  }
  const idx = parentInstance.children.indexOf(beforeChild);
  if (idx !== -1) {
    parentInstance.children.splice(idx, 0, child);
  } else {
    parentInstance.children.push(child);
  }
}

export function insertInContainerBefore(container, child, beforeChild) {
  insertBefore(container, child, beforeChild);
}

export function removeChild(parentInstance, child) {
  const idx = parentInstance.children.indexOf(child);
  if (idx !== -1) {
    parentInstance.children.splice(idx, 1);
  }
}

export function removeChildFromContainer(container, child) {
  removeChild(container, child);
}

export function commitUpdate(instance, _type, _oldProps, newProps, _internalHandle) {
  instance.value = newProps && newProps.value !== undefined ? newProps.value : null;
}

export function commitMount(_instance, _type, _newProps, _internalHandle) {}

export function commitTextUpdate(textInstance, _oldText, newText) {
  textInstance.text = newText;
}

export function resetTextContent(instance) {
  instance.value = null;
}

export function hideInstance(instance) {
  instance.hidden = true;
}

export function hideTextInstance(textInstance) {
  textInstance.hidden = true;
}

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

export function createFragmentInstance() {
  return null;
}
export function updateFragmentInstanceFiber() {}
export function commitNewChildToFragmentInstance() {}
export function deleteChildFromFragmentInstance() {}
export function getCurrentGestureOffset() {
  return 0;
}

// --- In-memory Hydration Host Boundary (for ReactFiberHydrationContext.js) ---

export function isSuspenseInstancePending(instance) {
  return instance.kind === "suspense" && instance.state === "pending";
}
export function isSuspenseInstanceFallback(instance) {
  return instance.kind === "suspense" && instance.state === "fallback";
}
export function getSuspenseInstanceFallbackErrorDetails(_instance) {
  return { digest: undefined };
}
export function registerSuspenseInstanceRetry(instance, callback) {
  instance.retry = callback;
}
export function canHydrateFormStateMarker(_instance) {
  return false;
}
export function isFormStateMarkerMatching(_instance) {
  return false;
}
export function getNextHydratableSibling(instance) {
  return instance.nextSibling ?? null;
}
export function getNextHydratableSiblingAfterSingleton(instance) {
  return instance.nextSibling ?? null;
}
export function getFirstHydratableChild(parentInstance) {
  return parentInstance.firstChild ?? null;
}
export function getFirstHydratableChildWithinContainer(container) {
  return container.firstChild ?? null;
}
export function getFirstHydratableChildWithinActivityInstance(instance) {
  return instance.firstChild ?? null;
}
export function getFirstHydratableChildWithinSuspenseInstance(instance) {
  return instance.firstChild ?? null;
}
export function getFirstHydratableChildWithinSingleton(instance) {
  return instance.firstChild ?? null;
}
export function canHydrateInstance(instance, type, _props, _inRoot) {
  return instance.kind === "element" && instance.type === type ? instance : null;
}
export function canHydrateTextInstance(instance, text, _inRoot) {
  if (text === "") return null;
  return instance.kind === "text" ? instance : null;
}
export function canHydrateActivityInstance(instance, _inRoot) {
  return instance.kind === "activity" ? instance : null;
}
export function canHydrateSuspenseInstance(instance, _inRoot) {
  return instance.kind === "suspense" ? instance : null;
}
export function hydrateInstance(instance, _type, props, _hostContext, _internalHandle) {
  instance.hydrated = true;
  if (props && props.value !== undefined) {
    instance.value = props.value;
  }
  return true;
}
export function hydrateTextInstance(textInstance, text, _internalHandle) {
  textInstance.hydrated = true;
  return textInstance.text !== text;
}
export function hydrateActivityInstance(activityInstance, _internalHandle) {
  activityInstance.hydrated = true;
}
export function hydrateSuspenseInstance(suspenseInstance, _internalHandle) {
  suspenseInstance.hydrated = true;
}
export function getNextHydratableInstanceAfterActivityInstance(instance) {
  return instance.nextSibling ?? null;
}
export function getNextHydratableInstanceAfterSuspenseInstance(instance) {
  return instance.nextSibling ?? null;
}
export function commitHydratedInstance(_instance) {}
export function commitHydratedContainer(_container) {}
export function commitHydratedActivityInstance(_instance) {}
export function commitHydratedSuspenseInstance(_instance) {}
export function finalizeHydratedChildren(_instance, _type, _props, _hostContext) {
  return false;
}
export function flushHydrationEvents(_container) {}
export function clearActivityBoundary(_instance) {}
export function clearSuspenseBoundary(_instance) {}
export function clearActivityBoundaryFromContainer(_container) {}
export function clearSuspenseBoundaryFromContainer(_container) {}
export function hideDehydratedBoundary(instance) {
  instance.hidden = true;
}
export function unhideDehydratedBoundary(instance) {
  instance.hidden = false;
}
export function shouldDeleteUnhydratedTailInstances(_type) {
  return true;
}
export function diffHydratedPropsForDevWarnings() {
  return null;
}
export function diffHydratedTextForDevWarnings() {
  return null;
}
export function describeHydratableInstanceForDevWarnings() {
  return "";
}
export function validateHydratableInstance() {}
export function validateHydratableTextInstance() {}
