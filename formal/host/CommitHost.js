/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {trackHostMutation} from 'react-reconciler/src/ReactFiberMutationTracking';

/**
 * The host of `ReactFiberConfig.js`, for the commit phase. Its nodes are plain objects without
 * ids, and it is as strict as the DOM: to insert before a node, or to remove a node, that isn't a
 * child of the parent throws. It also has what that host leaves out:
 *
 * - hydration of a tree of nodes that a test makes with `createServerNode`,
 * - fragment instances with listeners, which `traverse` lists as React DOM does,
 * - view transitions and gestures that a test starts, finishes and measures,
 * - commits that wait for a resource (the prop `wait`),
 * - the selectors of `ReactTestSelectors.js`.
 */

import {
  getFragmentParentInstanceOrContainerFiber,
  traverseFragmentInstancesAndTextInstances,
} from '../../packages/react-reconciler/src/ReactFiberTreeReflection.js';

export * from '../../packages/react-reconciler/src/ReactFiberConfigWithNoPersistence.js';
export * from '../../packages/react-reconciler/src/ReactFiberConfigWithNoResources.js';
export * from '../../packages/react-reconciler/src/ReactFiberConfigWithNoSingletons.js';
export * from '../../packages/react-reconciler/src/ReactFiberConfigWithNoScopes.js';
export * from '../../packages/react-reconciler/src/ReactFiberConfigWithNoMicrotasks.js';

const NO_EVENT_PRIORITY = 0;
const DEFAULT_EVENT_PRIORITY = 0b0000000000000000000000000100000;
const NO_CONTEXT = {};

const noop = () => {};
const returnFalse = () => false;
const returnTrue = () => true;
const returnNull = () => null;

/** What a test reads and sets. */
export const host = {
  /** Calls of the host that a test asks for, in order. */
  log: null,
  /** The view transition or gesture that runs, or null. */
  transition: null,
  /** Whether a commit that waits for a view transition goes on by itself when that finishes. */
  releases: true,
  /** Whether `startViewTransition` waits for the test to run its callbacks. */
  animates: false,
  /** Resources that have not loaded. A commit with `wait` set to one of them waits. */
  pending: new Set(),
  /** The commits that wait. */
  suspended: [],
  /** Called with the container before and after React mutates it. */
  beforeCommit: null,
  afterCommit: null,
  /** Called when a view transition starts, which is when the browser takes the old snapshot. */
  onStart: null,
};

const log = entry => {
  if (host.log !== null) host.log.push(entry);
};

export const rendererVersion = 'formal-0.0.1';
export const rendererPackageName = 'react-formal-commit-host';
export const extraDevToolsConfig = null;
export const isPrimaryRenderer = true;
export const warnsIfNotActing = false;
export const supportsMutation = true;
export const supportsHydration = true;
export const supportsTestSelectors = true;

export const noTimeout = -1;
export const scheduleTimeout = setTimeout;
export const cancelTimeout = clearTimeout;

export const NotPendingTransition = null;
export const HostTransitionContext = {
  $$typeof: Symbol.for('react.context'),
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
export const bindToConsole = (_methodName, args) => () => args;

export const getRootHostContext = () => NO_CONTEXT;
export const getChildHostContext = parentContext => parentContext;
export const getPublicInstance = instance => instance;
export function prepareForCommit(container) {
  if (host.beforeCommit !== null) host.beforeCommit(container);
  return null;
}
export function resetAfterCommit(container) {
  if (host.afterCommit !== null) host.afterCommit(container);
}
export const preparePortalMount = noop;
export const getInstanceFromNode = node => node.fiber ?? null;
export const beforeActiveInstanceBlur = noop;
export const afterActiveInstanceBlur = noop;
export const detachDeletedInstance = noop;
export const resetFormInstance = noop;

// Nodes

export function createHostContainer() {
  return {kind: 'container', parent: null, hidden: false, children: []};
}

const readValue = props => (props && props.value !== undefined ? props.value : null);
const readText = props =>
  props && (typeof props.children === 'string' || typeof props.children === 'number')
    ? `${props.children}`
    : null;

export function createInstance(type, props, _container, _context, fiber) {
  const instance = {
    kind: 'element',
    type,
    value: readValue(props),
    text: readText(props),
    parent: null,
    hidden: false,
    children: [],
  };
  // Only the selectors need it. Without it a node doesn't keep old fibers alive.
  if (props && props.tracked === true) instance.fiber = fiber;
  return instance;
}

export function createTextInstance(text) {
  return {kind: 'text', text, parent: null, hidden: false, children: []};
}

/** A node of the server's tree. `kind` can also be `suspense` or `activity`. */
export function createServerNode(kind, fields, children) {
  const node = {
    kind,
    value: null,
    text: null,
    ...fields,
    parent: null,
    hidden: false,
    server: true,
    children: [],
  };
  for (const child of children) {
    child.parent = node;
    node.children.push(child);
  }
  return node;
}

const detach = child => {
  const parent = child.parent;
  if (parent === null) return;
  const index = parent.children.indexOf(child);
  if (index === -1) throw new Error('A node has a parent that it is not a child of.');
  parent.children.splice(index, 1);
  child.parent = null;
};

export function appendInitialChild(parent, child) {
  detach(child);
  child.parent = parent;
  parent.children.push(child);
}

export const finalizeInitialChildren = returnFalse;

export function shouldSetTextContent(_type, props) {
  return typeof props.children === 'string' || typeof props.children === 'number';
}

const logOrder = (parent, child) => {
  if (host.log !== null) {
    host.log.push({node: child.type, order: parent.children.map(node => node.type)});
  }
};

export function appendChild(parent, child) {
  detach(child);
  child.parent = parent;
  parent.children.push(child);
  logOrder(parent, child);
}
export const appendChildToContainer = appendChild;

/**
 * Whether `node` is a child of `parent`. In React DOM the content of a server boundary sits between
 * two comments, next to the siblings of the boundary, so the markers in between don't count.
 */
const isChildOf = (parent, node) => {
  let current = node.parent;
  while (current !== parent && current !== null) {
    if (current.kind !== 'suspense' && current.kind !== 'activity') return false;
    current = current.parent;
  }
  return current !== null;
};

export function insertBefore(parent, child, beforeChild) {
  if (!isChildOf(parent, beforeChild)) {
    throw new Error('insertBefore: the node to insert before is not a child of this node.');
  }
  detach(child);
  const siblings = beforeChild.parent.children;
  child.parent = beforeChild.parent;
  siblings.splice(siblings.indexOf(beforeChild), 0, child);
  logOrder(parent, child);
}
export const insertInContainerBefore = insertBefore;

export function removeChild(parent, child) {
  if (!isChildOf(parent, child)) {
    throw new Error('removeChild: the node to remove is not a child of this node.');
  }
  detach(child);
}
export const removeChildFromContainer = removeChild;

export function commitUpdate(instance, _type, oldProps, newProps) {
  instance.value = readValue(newProps);
  const text = readText(newProps);
  if (text !== null) instance.text = text;
  else if (readText(oldProps) !== null) instance.text = null;
  // The reconciler leaves this to the renderer for props.
  if (readValue(oldProps) !== readValue(newProps) || readText(oldProps) !== text) {
    trackHostMutation();
  }
}

export const commitMount = noop;

export function commitTextUpdate(textInstance, _oldText, newText) {
  textInstance.text = newText;
}

export function resetTextContent(instance) {
  instance.text = null;
}

export function hideInstance(instance) {
  instance.hidden = true;
}
export const hideTextInstance = hideInstance;

export function unhideInstance(instance) {
  instance.hidden = false;
}

export function unhideTextInstance(textInstance, text) {
  textInstance.hidden = false;
  textInstance.text = text;
}

export function clearContainer(container) {
  for (const child of container.children) child.parent = null;
  container.children = [];
}

// Clones, for a gesture

export function cloneMutableInstance(instance, keepChildren) {
  const clone = {...instance, parent: null, children: []};
  if (keepChildren) {
    for (const child of instance.children) {
      const copy = cloneMutableInstance(child, true);
      copy.parent = clone;
      clone.children.push(copy);
    }
  }
  return clone;
}

export const cloneMutableTextInstance = textInstance => ({
  ...textInstance,
  parent: null,
  children: [],
});

// Fragment instances

export function createFragmentInstance(fiber) {
  return {kind: 'fragment', fiber, listens: false, attached: []};
}

export function updateFragmentInstanceFiber(fiber, instance) {
  instance.fiber = fiber;
}

export function commitNewChildToFragmentInstance(child, instance) {
  if (!instance.listens || instance.attached.includes(child)) return;
  instance.attached.push(child);
  log({call: 'attach', instance, child});
}

export function deleteChildFromFragmentInstance(child, instance) {
  if (!instance.attached.includes(child)) return;
  instance.attached = instance.attached.filter(other => other !== child);
  log({call: 'detach', instance, child});
}

/** The host children of a fragment instance, as `addEventListener` of React DOM finds them. */
export function getFragmentChildren(instance) {
  const nodes = [];
  traverseFragmentInstancesAndTextInstances(instance.fiber, child => {
    nodes.push(child.stateNode);
    return false;
  });
  return nodes;
}

export function getFragmentParent(instance) {
  const fiber = getFragmentParentInstanceOrContainerFiber(instance.fiber);
  return fiber === null ? null : fiber.stateNode.containerInfo ?? fiber.stateNode;
}

/** What `addEventListener` of a fragment instance does. */
export function listenToFragment(instance) {
  if (instance.listens) return;
  instance.listens = true;
  instance.attached = getFragmentChildren(instance);
}

// Commits that wait for a resource

const isPending = props => props.wait !== undefined && host.pending.has(props.wait);

export const maySuspendCommit = (_type, props) => props.wait !== undefined;
export const maySuspendCommitOnUpdate = (_type, oldProps, newProps) =>
  newProps.wait !== undefined && newProps.wait !== oldProps.wait;
export const maySuspendCommitInSyncRender = (_type, props) => props.sync === true;
export const preloadInstance = (_instance, _type, props) => !isPending(props);

export const startSuspendingCommit = () => ({waits: [], commit: null, blocked: false});

export function suspendInstance(state, _instance, _type, props) {
  if (isPending(props)) state.waits.push(props.wait);
}

export function suspendOnActiveViewTransition(state) {
  if (host.transition !== null) state.blocked = true;
}

export function waitForCommitToBeReady(state) {
  if (state.waits.length === 0 && !state.blocked) return null;
  return commit => {
    state.commit = commit;
    host.suspended.push(state);
    return () => {
      state.commit = null;
      host.suspended = host.suspended.filter(other => other !== state);
    };
  };
}

/** Commits what no longer waits. */
export function flushSuspendedCommits() {
  for (const state of [...host.suspended]) {
    state.waits = state.waits.filter(wait => host.pending.has(wait));
    if (host.transition === null) state.blocked = false;
    if (state.waits.length > 0 || state.blocked || state.commit === null) continue;
    host.suspended = host.suspended.filter(other => other !== state);
    const commit = state.commit;
    state.commit = null;
    commit();
  }
}

export const getSuspendedCommitReason = returnNull;

// View transitions and gestures

const isInDocument = node => {
  let top = node;
  while (top.parent !== null) top = top.parent;
  return top.kind === 'container';
};

export function applyViewTransitionName(instance, name, className) {
  instance.transitionName = name;
  instance.transitionClass = className ?? null;
  log({call: 'apply', instance, name});
}

export function restoreViewTransitionName(instance, _props) {
  delete instance.transitionName;
  delete instance.transitionClass;
  log({call: 'restore', instance});
}

export function cancelViewTransitionName(instance, name, _props) {
  delete instance.transitionName;
  delete instance.transitionClass;
  log({call: 'cancel', instance, name});
}

export function cancelRootViewTransitionName(container) {
  container.canceled = true;
}

export function restoreRootViewTransitionName(container) {
  delete container.canceled;
}

export function cloneRootViewTransitionContainer(container) {
  const clone = {kind: 'clone', parent: null, hidden: false, children: []};
  container.clone = clone;
  return clone;
}

export function removeRootViewTransitionClone(container, clone) {
  if (container.clone !== clone) throw new Error('There is no such clone of the root.');
  delete container.clone;
}

const isShown = node => {
  for (let current = node; current !== null; current = current.parent) {
    if (current.hidden) return false;
  }
  return true;
};

const indexOf = node => (node.parent === null ? -1 : node.parent.children.indexOf(node));

const measure = instance => ({
  place: indexOf(instance),
  size: instance.children.length + (instance.text === null ? 0 : instance.text.length),
  inViewport: instance.value !== 'offscreen' && isShown(instance),
});

export const measureInstance = measure;
export const measureClonedInstance = measure;
export const wasInstanceInViewport = measurement => measurement.inViewport;
export const hasInstanceChanged = (before, after) =>
  before.place !== after.place || before.size !== after.size;
export const hasInstanceAffectedParent = (before, after) => before.size !== after.size;

const finishTransition = transition => {
  if (transition.finished) return;
  transition.finished = true;
  if (host.transition === transition) host.transition = null;
  for (const listener of transition.listeners) listener();
  // `finished` of the browser's transition is a promise, so a commit that waits for it comes later.
  if (host.releases && host.suspended.length > 0) queueMicrotask(flushSuspendedCommits);
};

export function startViewTransition(
  _suspendedState,
  _container,
  types,
  mutationCallback,
  layoutCallback,
  afterMutationCallback,
  spawnedWorkCallback,
  passiveCallback,
) {
  const transition = {kind: 'transition', types, finished: false, listeners: [], steps: []};
  transition.steps = [
    // The browser took the old snapshot.
    () => {
      mutationCallback();
      layoutCallback();
      afterMutationCallback();
    },
    // `ready`.
    spawnedWorkCallback,
    // `finished`.
    () => {
      finishTransition(transition);
      passiveCallback();
    },
  ];
  host.transition = transition;
  if (host.onStart !== null) host.onStart();
  if (!host.animates) {
    while (transition.steps.length > 0) transition.steps.shift()();
  }
  return transition;
}

export function startGestureTransition(
  _suspendedState,
  _container,
  timeline,
  _rangeStart,
  _rangeEnd,
  types,
  mutationCallback,
  animateCallback,
  _errorCallback,
  finishedCallback,
) {
  const transition = {kind: 'gesture', timeline, types, finished: false, listeners: [], steps: []};
  transition.steps = [mutationCallback, animateCallback];
  if (typeof finishedCallback === 'function') transition.listeners.push(finishedCallback);
  host.transition = transition;
  if (!host.animates) {
    while (transition.steps.length > 0) transition.steps.shift()();
  }
  return transition;
}

/** Runs the next callback of the transition, as the browser does. */
export function stepTransition() {
  const transition = host.transition;
  if (transition === null || transition.steps.length === 0) return false;
  transition.steps.shift()();
  return true;
}

export function stopViewTransition(transition) {
  // `skipTransition` still runs the callbacks that have not run.
  while (transition.steps.length > 0) transition.steps.shift()();
  finishTransition(transition);
}

export function addViewTransitionFinishedListener(transition, callback) {
  if (transition.finished) callback();
  else transition.listeners.push(callback);
}

export const createViewTransitionInstance = name => ({kind: 'transition-ref', name});
export const getCurrentGestureOffset = timeline => timeline.offset;

// Hydration

const getSibling = node => {
  if (node.parent === null) return null;
  const siblings = node.parent.children;
  return siblings[siblings.indexOf(node) + 1] ?? null;
};
const getFirstChild = node => node.children[0] ?? null;

export const isSuspenseInstancePending = node => node.state === 'pending';
export const isSuspenseInstanceFallback = node => node.state === 'fallback';
export const getSuspenseInstanceFallbackErrorDetails = () => ({digest: undefined});
export function registerSuspenseInstanceRetry(node, callback) {
  // The server can finish the boundary between the render and the commit.
  if (node.state === 'pending') node.retry = callback;
  else callback();
}
export const canHydrateFormStateMarker = returnNull;
export const isFormStateMarkerMatching = returnFalse;

export const getNextHydratableSibling = getSibling;
export const getNextHydratableSiblingAfterSingleton = getSibling;
export const getNextHydratableInstanceAfterActivityInstance = getSibling;
export const getNextHydratableInstanceAfterSuspenseInstance = getSibling;

export const getFirstHydratableChild = getFirstChild;
export const getFirstHydratableChildWithinContainer = getFirstChild;
export const getFirstHydratableChildWithinActivityInstance = getFirstChild;
export const getFirstHydratableChildWithinSuspenseInstance = getFirstChild;
export const getFirstHydratableChildWithinSingleton = getFirstChild;

export const canHydrateInstance = (node, type) =>
  node.kind === 'element' && node.type === type ? node : null;
export const canHydrateTextInstance = (node, text) =>
  text !== '' && node.kind === 'text' ? node : null;
export const canHydrateActivityInstance = node => (node.kind === 'activity' ? node : null);
export const canHydrateSuspenseInstance = node => (node.kind === 'suspense' ? node : null);

export function hydrateInstance(instance, _type, props) {
  // As in React DOM, text is compared, and other props of the server stay.
  if (instance.text !== readText(props)) return false;
  instance.value = readValue(props);
  instance.hydrated = (instance.hydrated ?? 0) + 1;
  return true;
}

export function hydrateTextInstance(textInstance, text) {
  if (textInstance.text !== text) return false;
  textInstance.hydrated = (textInstance.hydrated ?? 0) + 1;
  return true;
}

export const hydrateActivityInstance = noop;
export const hydrateSuspenseInstance = noop;

/** A boundary's marker leaves the tree, and its content stays, as with the comments of React DOM. */
const unwrap = node => {
  const parent = node.parent;
  if (parent === null) throw new Error('A boundary hydrated that is not in the tree.');
  for (const child of node.children) {
    child.parent = parent;
  }
  parent.children.splice(parent.children.indexOf(node), 1, ...node.children);
  node.children = [];
  node.parent = null;
};

export const commitHydratedInstance = noop;
export const commitHydratedContainer = noop;
export const commitHydratedActivityInstance = unwrap;
export const commitHydratedSuspenseInstance = unwrap;
export const finalizeHydratedChildren = returnFalse;
export const flushHydrationEvents = noop;
export const clearActivityBoundary = removeChild;
export const clearSuspenseBoundary = removeChild;
export const clearActivityBoundaryFromContainer = removeChild;
export const clearSuspenseBoundaryFromContainer = removeChild;
/** The nodes of a boundary that has no element of its own. */
const getContent = node =>
  node.children.flatMap(child =>
    child.kind === 'suspense' || child.kind === 'activity' ? getContent(child) : [child],
  );
export const hideDehydratedBoundary = node => getContent(node).forEach(hideInstance);
export const unhideDehydratedBoundary = node => getContent(node).forEach(unhideInstance);
export const shouldDeleteUnhydratedTailInstances = returnTrue;
const getProps = value => (value === null || value === undefined ? {} : {value});
export const diffHydratedPropsForDevWarnings = (instance, _type, props) =>
  (instance.value ?? null) === (props.value ?? null) ? null : {value: instance.value ?? null};
export const diffHydratedTextForDevWarnings = (textInstance, text) =>
  textInstance.text === text ? null : textInstance.text;
export const describeHydratableInstanceForDevWarnings = node => {
  if (node.kind === 'text') return node.text;
  if (node.kind === 'suspense') return {type: 'Suspense', props: {}};
  if (node.kind === 'activity') return {type: 'Activity', props: {}};
  return {type: node.type, props: getProps(node.value)};
};
export const validateHydratableInstance = returnTrue;
export const validateHydratableTextInstance = returnTrue;

// Selectors

export const findFiberRoot = node => node.root ?? null;
export const getBoundingRect = node => node.rect ?? {x: 0, y: 0, width: 0, height: 0};
export const getTextContent = fiber =>
  fiber.tag === 6 ? fiber.memoizedProps : readText(fiber.memoizedProps);
export const isHiddenSubtree = fiber => fiber.memoizedProps?.hidden === true;
export const matchAccessibilityRole = (node, role) => node.role === role;
export function setFocusIfFocusable(node) {
  if (!isInDocument(node) || node.value !== 'focusable') return false;
  host.focused = node;
  return true;
}
export function setupIntersectionObserver(targets, callback) {
  const observer = {targets: [...targets], callback, disconnected: false};
  host.observer = observer;
  return {
    disconnect: () => {
      observer.disconnected = true;
    },
    observe: node => {
      observer.targets.push(node);
    },
    unobserve: node => {
      observer.targets = observer.targets.filter(target => target !== node);
    },
  };
}
