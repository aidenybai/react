/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The host of `ReactFiberConfig.js` with what a browser adds: microtasks, the
 * priority of the current event, images in a `ViewTransition` that hold back a
 * commit until they load, and gestures. A model sets `browser` and calls
 * `loadImage`. A commit animates nothing, as in a browser without
 * `document.startViewTransition`, but a gesture has a view transition.
 */
import {createInstance as createHostInstance} from './ReactFiberConfig.js';

export * from './ReactFiberConfig.js';

const NO_EVENT_PRIORITY = 0;
const DEFAULT_EVENT_PRIORITY = 0b0000000000000000000000000100000;

export const browser = {
  /** The priority of the current event, as `getEventPriority` of React DOM gives it. */
  eventPriority: DEFAULT_EVENT_PRIORITY,
  /** Whether the current event is a `popstate`. */
  isPopState: false,
  loadedImages: [],
  /** Commits that wait for images, each with the sources that it waits for. */
  waitingCommits: [],
  /** The transition types that each commit of a transition got, in order. */
  transitionTypes: [],
  /** The timelines of the gestures whose view transition runs. */
  runningGestures: [],
  /** The fiber of the last `form`, which React DOM finds through the DOM node. */
  formFiber: null,
  /** How often React reset a form. */
  formResets: 0,
  /** The container with the nodes of the server. */
  serverContainer: null,
};

export function createInstance(type, props, _container, _context, fiber) {
  if (type === 'form') browser.formFiber = fiber;
  return createHostInstance(type, props);
}

export function resetFormInstance() {
  browser.formResets++;
}

export const supportsMicrotasks = true;
// A job of a promise, so that it takes its turn among the other promises. The jobs run at the
// end of an action. The queue of `World.ts` would run them all before the first promise.
export const scheduleMicrotask = callback => {
  Promise.resolve().then(callback);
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
    : browser.eventPriority;
}
export const shouldAttemptEagerTransition = () => browser.isPopState;

export const scheduleTimeout = setTimeout;
export const cancelTimeout = clearTimeout;

const isLoaded = props => browser.loadedImages.includes(props.value);
export const maySuspendCommit = type => type === 'image';
export const maySuspendCommitOnUpdate = (type, oldProps, newProps) =>
  type === 'image' && oldProps.value !== newProps.value;
export const preloadInstance = (_instance, _type, props) => isLoaded(props);
export const startSuspendingCommit = () => ({images: []});
export function suspendInstance(state, _instance, _type, props) {
  if (!isLoaded(props)) state.images.push(props.value);
}
export function waitForCommitToBeReady(state) {
  if (state.images.length === 0) return null;
  return commit => {
    const waiting = {images: state.images, commit};
    browser.waitingCommits.push(waiting);
    return () => {
      browser.waitingCommits = browser.waitingCommits.filter(other => other !== waiting);
    };
  };
}
export function loadImage(value) {
  browser.loadedImages.push(value);
  for (const waiting of browser.waitingCommits) {
    if (waiting.images.every(image => browser.loadedImages.includes(image))) {
      browser.waitingCommits = browser.waitingCommits.filter(other => other !== waiting);
      waiting.commit();
    }
  }
}

export function startViewTransition(
  _state,
  _container,
  types,
  mutationCallback,
  layoutCallback,
  _afterMutationCallback,
  spawnedWorkCallback,
) {
  if (types !== null) browser.transitionTypes.push([...types]);
  // What React DOM does when the browser has no view transitions.
  mutationCallback();
  layoutCallback();
  spawnedWorkCallback();
  return null;
}
export function startGestureTransition(
  _state,
  _container,
  timeline,
  _rangeStart,
  _rangeEnd,
  _types,
  mutationCallback,
  animateCallback,
) {
  browser.runningGestures.push(timeline);
  Promise.resolve().then(mutationCallback).then(animateCallback);
  return timeline;
}
export function stopViewTransition(timeline) {
  browser.runningGestures = browser.runningGestures.filter(other => other !== timeline);
}
export const getCurrentGestureOffset = timeline => timeline.currentTime;

const noop = () => {};
export const applyViewTransitionName = noop;
export const restoreViewTransitionName = noop;
export const cancelViewTransitionName = noop;
export const cancelRootViewTransitionName = noop;
export const restoreRootViewTransitionName = noop;
export const cloneRootViewTransitionContainer = () => ({kind: 'container', children: []});
export const removeRootViewTransitionClone = noop;
export const measureInstance = () => null;
export const measureClonedInstance = () => null;
export const wasInstanceInViewport = () => true;
export const hasInstanceChanged = () => true;
export const hasInstanceAffectedParent = () => false;
export const addViewTransitionFinishedListener = noop;
export const createViewTransitionInstance = name => ({name});

// The nodes of the server are flat, as in the DOM: a dehydrated boundary is a `suspense` or an
// `activity` node, then its content, then an `end` node. The content may have boundaries itself.
const siblings = () => browser.serverContainer.children;
const findEnd = inst => {
  let depth = 0;
  return siblings().findIndex((node, index) => {
    if (index < siblings().indexOf(inst)) return false;
    if (node.kind === 'suspense' || node.kind === 'activity') depth++;
    if (node.kind === 'end') depth--;
    return depth === 0;
  });
};
const getAt = index => {
  const node = siblings()[index];
  return node === undefined || node.kind === 'end' ? null : node;
};
const getNext = inst => getAt(siblings().indexOf(inst) + 1);
const getNextAfterBoundary = inst => getAt(findEnd(inst) + 1);
const getContent = inst => siblings().slice(siblings().indexOf(inst) + 1, findEnd(inst));
const clearBoundary = (container, inst) => {
  container.children.splice(container.children.indexOf(inst), getContent(inst).length + 2);
};
export const getNextHydratableSibling = getNext;
export const getFirstHydratableChild = () => null;
export const getFirstHydratableChildWithinContainer = container => container.children[0] ?? null;
export const getFirstHydratableChildWithinSuspenseInstance = getNext;
export const getFirstHydratableChildWithinActivityInstance = getNext;
export const getNextHydratableInstanceAfterSuspenseInstance = getNextAfterBoundary;
export const getNextHydratableInstanceAfterActivityInstance = getNextAfterBoundary;
export const clearSuspenseBoundaryFromContainer = clearBoundary;
export const clearActivityBoundaryFromContainer = clearBoundary;
export function hideDehydratedBoundary(inst) {
  for (const node of getContent(inst)) node.hidden = true;
}
export function unhideDehydratedBoundary(inst) {
  for (const node of getContent(inst)) node.hidden = false;
}
