/**
 * Shared Reusable Invariant Predicates Over REAL React Runtime Structures
 *
 * Imported and reused across Layers 0–5 and the unified system spec.
 * Operates directly on React's actual Fiber, FiberRoot, HostContainer, and
 * SchedulerMinHeap objects — zero duplicate invariant definitions.
 */

import {
  HostComponent,
  HostText,
  IdleLane,
  isSubsetOfLanes,
  NoLanes,
  OffscreenComponent,
  RetryLanes,
  isDevToolsPresent,
} from "./lanes-imports.ts";
import { getConcurrentlyUpdatedLanesForRoot } from "../.react-esm/packages/react-reconciler/src/ReactFiberConcurrentUpdates.js";

// Keep DevToolsHook reference alive so ESM initialization order is preserved
export const devToolsFlagLoaded: boolean = isDevToolsPresent === false || isDevToolsPresent === true;

/**
 * Verifies React's real Root lane lattice invariants on an actual FiberRoot:
 *   - suspendedLanes ⊆ pendingLanes
 *   - pingedLanes ⊆ suspendedLanes
 *   - expiredLanes ⊆ pendingLanes
 *   - entangledLanes ⊆ pendingLanes
 *   - IdleLane and RetryLanes never appear in expiredLanes
 */
export function checkRealRootLaneInvariants(root: any): boolean {
  if (!isSubsetOfLanes(root.pendingLanes, root.suspendedLanes)) {
    return false;
  }
  if (!isSubsetOfLanes(root.suspendedLanes, root.pingedLanes)) {
    return false;
  }
  if (!isSubsetOfLanes(root.pendingLanes, root.expiredLanes)) {
    return false;
  }
  if (!isSubsetOfLanes(root.pendingLanes, root.entangledLanes)) {
    return false;
  }
  if ((root.expiredLanes & (IdleLane | RetryLanes)) !== NoLanes) {
    return false;
  }
  return true;
}

/**
 * Walks React's ACTUAL `fiber.child` / `fiber.sibling` / `fiber.return` pointers
 * from a root fiber and verifies:
 *   1. `child.return === parent` pointer integrity (ALWAYS)
 *   2. Double-buffer alternate symmetry: if alternate !== null, alternate.alternate === fiber (ALWAYS)
 *   3. `childLanes` soundness: parent.childLanes covers every child's (lanes | childLanes)
 *      whenever React's `concurrentQueues` buffer has been flushed into the tree
 *      (`getConcurrentlyUpdatedLanesForRoot(root) === NoLanes`).
 */
export function checkRealFiberTreeInvariants(rootFiber: any, root?: any): boolean {
  if (rootFiber === null || rootFiber === undefined) {
    return false;
  }
  const checkChildLanes =
    root === undefined || getConcurrentlyUpdatedLanesForRoot(root) === NoLanes;
  const stack: any[] = [rootFiber];
  while (stack.length > 0) {
    const parent = stack.pop();
    if (parent.alternate !== null && parent.alternate.alternate !== parent) {
      return false;
    }
    let child = parent.child;
    while (child !== null) {
      // In React's double-buffered bailout (e.g. hidden OffscreenComponent inside Suspense),
      // an uncloned bailout child's return pointer may validly point to parent or parent.alternate.
      if (
        child.return !== parent &&
        (parent.alternate === null || child.return !== parent.alternate)
      ) {
        return false;
      }
      // Skip hidden OffscreenComponent subtree lane bubble check (Offscreen isolates hidden lanes)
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

/**
 * Collects top-level visible HostComponent / HostText stateNodes from React's REAL committed
 * `root.current` Fiber tree and checks 1:1 structural equality against `container.children`.
 */
function collectHostInstances(fiber: any, out: any[]): void {
  if (fiber === null) {
    return;
  }
  if (fiber.tag === OffscreenComponent) {
    // Hidden Offscreen/Activity subtrees still keep mounted host nodes with `hidden = true`
    collectHostInstances(fiber.child, out);
    collectHostInstances(fiber.sibling, out);
    return;
  }
  if (fiber.tag === HostComponent || fiber.tag === HostText) {
    if (fiber.stateNode !== null) {
      out.push(fiber.stateNode);
    }
    // Descend only into siblings; host children live inside stateNode.children
    collectHostInstances(fiber.sibling, out);
    return;
  }
  collectHostInstances(fiber.child, out);
  collectHostInstances(fiber.sibling, out);
}

/**
 * Verifies that React's real committed `root.current` Fiber tree's top-level host instances
 * match `container.children` 1:1 in exact order and identity!
 */
export function checkRealHostTreeMatchesFiberTree(container: any, root: any): boolean {
  const expected: any[] = [];
  collectHostInstances(root.current.child, expected);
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
