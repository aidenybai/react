/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow
 */

import type {Fiber} from './ReactInternalTypes';
import type {TypeOfMode} from './ReactTypeOfMode';
import type {Container, HostContext, Instance} from './ReactFiberConfig';

import {
  enableOptimisticKey,
  enablePermanentTree,
  enableViewTransition,
} from 'shared/ReactFeatureFlags';
import isArray from 'shared/isArray';
import {REACT_ELEMENT_TYPE, REACT_OPTIMISTIC_KEY} from 'shared/ReactSymbols';

import {
  appendInitialChild,
  createInstance,
  createTextInstance,
  finalizeInitialChildren,
  supportsMutation,
  supportsResources,
} from './ReactFiberConfig';
import {createMountedHostFiber, createMountedTextFiber} from './ReactFiber';
import {isDevToolsPresent} from './ReactFiberDevToolsHook';
import {getHostContext, getRootHostContainer} from './ReactFiberHostContext';
import {getIsHydrating} from './ReactFiberHydrationContext';
import {
  HasViewTransitionMode,
  NoMode,
  ProfileMode,
  StrictEffectsMode,
  StrictLegacyMode,
} from './ReactTypeOfMode';

const MAX_DIRECT_MOUNT_DEPTH = 8;
const MAX_DIRECT_MOUNT_NODES = 32;

function isPlainMountableHtmlTag(type: string): boolean {
  switch (type) {
    case 'div':
    case 'span':
    case 'a':
    case 'p':
    case 'li':
    case 'tr':
    case 'td':
    case 'th':
    case 'tbody':
    case 'thead':
    case 'table':
    case 'section':
    case 'ul':
    case 'ol':
    case 'h1':
    case 'h2':
    case 'h3':
    case 'h4':
    case 'h5':
    case 'h6':
    case 'strong':
    case 'em':
    case 'b':
    case 'i':
    case 'small':
    case 'code':
    case 'pre':
    case 'nav':
    case 'main':
    case 'header':
    case 'footer':
    case 'article':
    case 'aside':
    case 'label':
      return true;
    default:
      return false;
  }
}

function isTextValue(value: any): boolean {
  return (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'bigint'
  );
}

let scannedNodes = 0;

function isPureMountableElement(element: any, depth: number): boolean {
  if (
    depth > MAX_DIRECT_MOUNT_DEPTH ||
    ++scannedNodes > MAX_DIRECT_MOUNT_NODES
  ) {
    return false;
  }
  if (
    typeof element !== 'object' ||
    element === null ||
    element.$$typeof !== REACT_ELEMENT_TYPE
  ) {
    return false;
  }
  const type = element.type;
  if (typeof type !== 'string' || !isPlainMountableHtmlTag(type)) {
    return false;
  }
  if (enableOptimisticKey && element.key === REACT_OPTIMISTIC_KEY) {
    return false;
  }
  const props = element.props;
  if (
    props == null ||
    props.ref != null ||
    props.dangerouslySetInnerHTML != null ||
    props.is != null ||
    props.autoFocus != null
  ) {
    return false;
  }
  const children = props.children;
  if (
    children == null ||
    typeof children === 'boolean' ||
    isTextValue(children)
  ) {
    return true;
  }
  if (isArray(children)) {
    const len = children.length;
    if (len > MAX_DIRECT_MOUNT_NODES) {
      return false;
    }
    for (let i = 0; i < len; i++) {
      const child = children[i];
      if (child == null || typeof child === 'boolean') {
        continue;
      }
      if (isTextValue(child)) {
        if (++scannedNodes > MAX_DIRECT_MOUNT_NODES) {
          return false;
        }
        continue;
      }
      if (!isPureMountableElement(child, depth + 1)) {
        return false;
      }
    }
    return true;
  }
  return isPureMountableElement(children, depth + 1);
}

function mountPureHostElement(
  parentFiber: Fiber,
  element: any,
  index: number,
  rootContainerInstance: Container,
  hostContext: HostContext,
  mode: TypeOfMode,
): Fiber {
  const type: string = element.type;
  const props = element.props;
  const fiber = createMountedHostFiber(type, element.key, props, mode);
  fiber.return = parentFiber;
  fiber.index = index;

  const instance: Instance = createInstance(
    type,
    props,
    rootContainerInstance,
    hostContext,
    fiber,
  );
  fiber.stateNode = instance;

  const children = props.children;
  if (
    children != null &&
    typeof children !== 'boolean' &&
    !isTextValue(children)
  ) {
    if (isArray(children)) {
      let prevChild: Fiber | null = null;
      const len = children.length;
      for (let i = 0; i < len; i++) {
        const child = children[i];
        if (child == null || typeof child === 'boolean') {
          continue;
        }
        let childFiber: Fiber;
        if (isTextValue(child)) {
          // eslint-disable-next-line react-internal/safe-string-coercion
          const text = '' + child;
          if (text.length === 0) {
            continue;
          }
          childFiber = createMountedTextFiber(text, mode);
          childFiber.return = fiber;
          childFiber.index = i;
          const textNode = createTextInstance(
            text,
            rootContainerInstance,
            hostContext,
            childFiber,
          );
          childFiber.stateNode = textNode;
          appendInitialChild(instance, textNode);
        } else {
          childFiber = mountPureHostElement(
            fiber,
            child,
            i,
            rootContainerInstance,
            hostContext,
            mode,
          );
          appendInitialChild(instance, childFiber.stateNode);
        }
        if (prevChild === null) {
          fiber.child = childFiber;
        } else {
          prevChild.sibling = childFiber;
        }
        prevChild = childFiber;
      }
    } else {
      const childFiber = mountPureHostElement(
        fiber,
        children,
        0,
        rootContainerInstance,
        hostContext,
        mode,
      );
      fiber.child = childFiber;
      appendInitialChild(instance, childFiber.stateNode);
    }
  }

  finalizeInitialChildren(instance, type, props, hostContext);
  return fiber;
}

// Mounts a pure plain-HTML element subtree returned by a mounting component in
// one tight pass without pushing each descendant host element through the work
// loop. Returns true when workInProgress.child has been fully mounted and
// beginWork should return null.
export function tryMountPureHostSubtree(
  workInProgress: Fiber,
  nextChildren: any,
): boolean {
  if (
    !enablePermanentTree ||
    __DEV__ ||
    !supportsMutation ||
    !supportsResources ||
    getIsHydrating() ||
    isDevToolsPresent ||
    (workInProgress.mode &
      (ProfileMode | StrictEffectsMode | StrictLegacyMode)) !==
      NoMode ||
    (enableViewTransition &&
      (workInProgress.mode & HasViewTransitionMode) !== NoMode)
  ) {
    return false;
  }
  const hostContext = getHostContext();
  // HostContextNamespaceNone === 0 in ReactFiberConfigDOM. Only fast-mount
  // inside standard HTML namespace (not SVG/MathML).
  if ((hostContext as any) !== 0) {
    return false;
  }
  scannedNodes = 0;
  if (!isPureMountableElement(nextChildren, 0)) {
    return false;
  }
  const rootContainerInstance = getRootHostContainer();
  workInProgress.child = mountPureHostElement(
    workInProgress,
    nextChildren,
    0,
    rootContainerInstance,
    hostContext,
    workInProgress.mode,
  );
  return true;
}
