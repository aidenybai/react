/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {
  HostComponent,
  HostText,
  IdleLane,
  isSubsetOfLanes,
  NoLanes,
  OffscreenComponent,
  RetryLanes,
} from './lanes-imports.ts';
import {getConcurrentlyUpdatedLanesForRoot} from '../.react-esm/packages/react-reconciler/src/ReactFiberConcurrentUpdates.js';
import type {
  HostContainer,
  HostElement,
  LaneRootState,
  RealFiber,
  RealFiberRoot,
} from './types.ts';

export function checkRealRootLaneInvariants(root: LaneRootState): boolean {
  return (
    isSubsetOfLanes(root.pendingLanes, root.suspendedLanes) &&
    isSubsetOfLanes(root.suspendedLanes, root.pingedLanes) &&
    isSubsetOfLanes(root.pendingLanes, root.expiredLanes) &&
    isSubsetOfLanes(root.pendingLanes, root.entangledLanes) &&
    (root.expiredLanes & (IdleLane | RetryLanes)) === NoLanes
  );
}

export function checkRealFiberTreeInvariants(
  rootFiber: RealFiber,
  root?: RealFiberRoot,
): boolean {
  // React defers ancestor childLanes propagation in concurrentQueues until render start.
  const checkChildLanes =
    root === undefined || getConcurrentlyUpdatedLanesForRoot(root) === NoLanes;
  const stack: RealFiber[] = [rootFiber];

  while (stack.length > 0) {
    const parent = stack.pop()!;
    if (parent.alternate !== null && parent.alternate.alternate !== parent) {
      return false;
    }
    let child = parent.child;
    while (child !== null) {
      // Uncloned bailout children (e.g. under hidden Offscreen) may point to parent.alternate.
      const returnValid =
        child.return === parent ||
        (parent.alternate !== null && child.return === parent.alternate);
      if (!returnValid) {
        return false;
      }
      if (checkChildLanes && parent.tag !== OffscreenComponent) {
        const needed = child.lanes | child.childLanes;
        if ((parent.childLanes & needed) !== needed) {
          return false;
        }
      }
      stack.push(child);
      child = child.sibling;
    }
  }
  return true;
}

function collectTopLevelHostInstances(
  fiber: RealFiber | null,
  out: HostElement[],
): void {
  if (fiber === null) {
    return;
  }
  if (fiber.tag === HostComponent || fiber.tag === HostText) {
    if (fiber.stateNode !== null) {
      out.push(fiber.stateNode);
    }
    collectTopLevelHostInstances(fiber.sibling, out);
    return;
  }
  collectTopLevelHostInstances(fiber.child, out);
  collectTopLevelHostInstances(fiber.sibling, out);
}

export function checkRealHostTreeMatchesFiberTree(
  container: HostContainer,
  root: RealFiberRoot,
): boolean {
  const expected: HostElement[] = [];
  collectTopLevelHostInstances(root.current.child, expected);
  if (container.children.length !== expected.length) {
    return false;
  }
  for (let i = 0; i < expected.length; i++) {
    if (container.children[i] !== expected[i]) {
      return false;
    }
  }
  return true;
}

export function checkRealReconcilerSoundness(
  container: HostContainer,
  root: RealFiberRoot,
  checkHostTree: boolean = true,
): boolean {
  return (
    checkRealRootLaneInvariants(root) &&
    checkRealFiberTreeInvariants(root.current, root) &&
    (!checkHostTree || checkRealHostTreeMatchesFiberTree(container, root))
  );
}
