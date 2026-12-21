/**
 * Shared Reusable Invariant Walkers Over Live React Runtime Structures
 *
 * Operates directly on React's actual Fiber, FiberRoot, and HostContainer objects
 * so every reconciler spec shares a single, authoritative invariant implementation.
 */

import {
  HostComponent,
  HostText,
  IdleLane,
  isSubsetOfLanes,
  NoLanes,
  OffscreenComponent,
  RetryLanes,
} from "./lanes-imports.ts";
import { getConcurrentlyUpdatedLanesForRoot } from "../.react-esm/packages/react-reconciler/src/ReactFiberConcurrentUpdates.js";
import type {
  HostContainer,
  HostElement,
  LaneRootState,
  RealFiber,
  RealFiberRoot,
} from "./types.ts";

/**
 * Verifies React's Root lane lattice invariants on a live FiberRoot:
 *   suspendedLanes ⊆ pendingLanes, pingedLanes ⊆ suspendedLanes,
 *   expiredLanes ⊆ pendingLanes, entangledLanes ⊆ pendingLanes,
 *   and IdleLane / RetryLanes never expire.
 */
export function checkRealRootLaneInvariants(root: LaneRootState): boolean {
  return (
    isSubsetOfLanes(root.pendingLanes, root.suspendedLanes) &&
    isSubsetOfLanes(root.suspendedLanes, root.pingedLanes) &&
    isSubsetOfLanes(root.pendingLanes, root.expiredLanes) &&
    isSubsetOfLanes(root.pendingLanes, root.entangledLanes) &&
    (root.expiredLanes & (IdleLane | RetryLanes)) === NoLanes
  );
}

/**
 * Walks React's live `child` / `sibling` / `return` / `alternate` pointers and verifies:
 *   1. Double-buffer alternate symmetry (`alternate.alternate === fiber`).
 *   2. Parent `return` pointer integrity (`child.return === parent || child.return === parent.alternate`,
 *      accounting for uncloned bailout children under suspended `OffscreenComponent`).
 *   3. `childLanes` soundness whenever React's `concurrentQueues` buffer has been flushed
 *      into the tree (`getConcurrentlyUpdatedLanesForRoot(root) === NoLanes`).
 */
export function checkRealFiberTreeInvariants(
  rootFiber: RealFiber,
  root?: RealFiberRoot,
): boolean {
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

function collectTopLevelHostInstances(fiber: RealFiber | null, out: HostElement[]): void {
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

/**
 * Verifies 1:1 structural and instance-identity match between committed Host fibers
 * in `root.current` and `container.children`.
 */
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

/**
 * Unified reconciler soundness check reused across all full-reconciler specs.
 */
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
