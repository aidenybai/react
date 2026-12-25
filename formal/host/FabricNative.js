/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * What React Native gives the Fabric renderer (`react-native/react-private-interface`). The C++ side
 * is a tree of shadow nodes that never change after React hands them over with `completeRoot`: each
 * update is a clone. `native.problems` tells of a call that the real one doesn't allow.
 */
let nextNode = 1;
const sealed = new Set();
export const native = {
  /** The committed children of each surface, by its tag. */
  roots: new Map(),
  problems: [],
  /** Tags that `createNode` has got. */
  tags: new Set(),
  events: [],
  onEvent: null,
  /** The handler of the app for each event, if a spec has one. */
  onDispatch: null,
  /** Commands and accessibility events, with the node that they are for. */
  commands: [],
  hasStableText: false,
  /** What React asks for, in order, or null when no spec wants to know. */
  calls: null,
};
const log = call => {
  if (native.calls !== null) native.calls.push(call);
};

const makeNode = (tag, viewName, props, children, of = null) => {
  const node = {id: nextNode++, tag, viewName, props, children};
  log({type: 'make', of, id: node.id, tag, props, children: children.map(({id}) => id)});
  return node;
};
const isNode = node => typeof node === 'object' && node !== null && 'viewName' in node;
const requireNode = node => {
  if (!isNode(node)) native.problems.push(`${node} is not a node`);
};
const mergeProps = (props, diff) => {
  const next = {...props};
  for (const key in diff) {
    if (diff[key] === null) delete next[key];
    else next[key] = diff[key];
  }
  return next;
};
const seal = (node, tags) => {
  if (tags.has(node.tag)) native.problems.push(`The tag ${node.tag} is in the tree twice`);
  tags.add(node.tag);
  sealed.add(node);
  for (const child of node.children) seal(child, tags);
};

export const fabricUIManager = {
  createNode(tag, viewName, rootTag, props, handle) {
    if (native.tags.has(tag)) native.problems.push(`Two nodes got the tag ${tag}`);
    native.tags.add(tag);
    return makeNode(tag, viewName, mergeProps({}, props), []);
  },
  cloneNodeWithNewChildren(node, children = []) {
    requireNode(node);
    return makeNode(node.tag, node.viewName, node.props, [...children], node.id);
  },
  cloneNodeWithNewProps(node, props) {
    requireNode(node);
    return makeNode(
      node.tag,
      node.viewName,
      mergeProps(node.props, props),
      [...node.children],
      node.id,
    );
  },
  cloneNodeWithNewChildrenAndProps(node, first, second) {
    requireNode(node);
    const [children, props] = Array.isArray(first) ? [first, second] : [[], first];
    return makeNode(node.tag, node.viewName, mergeProps(node.props, props), [...children], node.id);
  },
  appendChild(parent, child) {
    requireNode(parent);
    requireNode(child);
    if (sealed.has(parent)) native.problems.push(`Node ${parent.tag} got a child after its commit`);
    parent.children.push(child);
    log({type: 'append', parent: parent.id, child: child.id});
  },
  createChildSet: () => [],
  appendChildToSet(set, child) {
    requireNode(child);
    set.push(child);
  },
  completeRoot(rootTag, children) {
    const tags = new Set();
    for (const child of children) seal(child, tags);
    native.roots.set(rootTag, [...children]);
    log({type: 'complete', children: children.map(({id}) => id)});
  },
  registerEventHandler(callback) {
    native.onEvent = callback;
  },
  unstable_DefaultEventPriority: 1,
  unstable_DiscreteEventPriority: 2,
  unstable_ContinuousEventPriority: 3,
  unstable_IdleEventPriority: 4,
  unstable_getCurrentEventPriority: () => 1,
  applyViewTransitionName() {},
  createViewTransitionInstance() {},
  startViewTransition: () => null,
  startViewTransitionReadyFinished() {},
  suspendOnActiveViewTransition() {},
  dispatchCommand(node, command, args) {
    native.commands.push([node, command, args]);
  },
  sendAccessibilityEvent(node, type) {
    native.commands.push([node, type]);
  },
  getBoundingClientRect: () => [0, 0, 1, 1],
  findNodeAtPoint() {},
};

const sameValue = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
export const createAttributePayload = ({children, ...props}) => props;
/** The attributes that differ, `null` for one that is gone, or `null` when all are the same. */
export const diffAttributePayloads = ({children: _, ...before}, {children: __, ...after}) => {
  const diff = {};
  for (const key in before) if (!(key in after)) diff[key] = null;
  for (const key in after) if (!sameValue(before[key], after[key])) diff[key] = after[key];
  return Object.keys(diff).length === 0 ? null : diff;
};

/** What a ref to a view gets. */
export const createPublicInstance = (tag, viewConfig, handle, publicRoot) => ({
  tag,
  handle,
  publicRoot,
});
export const createPublicTextInstance = handle => ({handle});
export const createPublicRootInstance = tag => ({rootTag: tag});
export const getNodeFromPublicInstance = instance => instance.handle.stateNode?.node ?? null;
export const getNativeTagFromPublicInstance = instance => instance.tag;
export const getInternalInstanceHandleFromPublicInstance = instance => instance.handle;

export const ReactNativeFeatureFlags = {
  enableStableFabricTextIdentity: () => native.hasStableText,
  viewTransitionEnabled: () => false,
};
export const ReactNativeViewConfigRegistry = {
  get: name => ({uiViewClassName: name, validAttributes: {value: true, style: true}}),
};
export const ReactFiberErrorDialog = {showErrorDialog: () => false};
export const RawEventEmitter = {
  emit(channel, event) {
    native.events.push([channel, event.eventName]);
  },
};
export const dispatchNativeEvent = (target, type) => {
  native.events.push([target === null ? null : target.tag, type]);
  native.onDispatch?.();
};
export const deepFreezeAndThrowOnMutationInDev = value => value;
