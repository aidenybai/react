/**
 * Layer 2 Spec — Double-Buffered Work Loop, childLanes/bubbleProperties & Keyed ChildFiber Verification
 *
 * Imports shared modules directly from:
 *   - ../core/lanes.ts
 *   - ../core/flags.ts
 *   - ../core/fiber.ts
 *   - ../reconciler/work-loop.ts
 *   - ../reconciler/child-fiber.ts
 *
 * Verifies:
 *   - Double-buffer isolation: in-progress wip mutations NEVER corrupt committed current tree
 *   - childLanes soundness on current AND wip trees across updates, yields, interruptions, bailouts, commits
 *   - subtreeFlags soundness after bubbleProperties on ready-to-commit wip tree
 *   - No lost updates across concurrent time-sliced rendering + Sync interruption & restart + bailout
 *   - Keyed ChildFiber reconciliation bijection, order preservation, deletion completeness, and minimal moves
 */

import {
  checkChildLanesSoundness,
  checkSubtreeFlagsSoundness,
} from "../core/fiber.ts";
import { MutationMask, Placement } from "../core/flags.ts";
import { NoLanes, SyncLane, TransitionLane1 } from "../core/lanes.ts";
import { reconcileKeyedChildren } from "../reconciler/child-fiber.ts";
import {
  commitWorkLoop,
  createStandardWorkLoop,
  ensureWorkStartedOrInterrupted,
  performUnitOfWorkStep,
  scheduleUpdateOnFiber,
  type WorkLoopState,
} from "../reconciler/work-loop.ts";

let wl: WorkLoopState = createStandardWorkLoop();
// Ground-truth total additions scheduled onto Parent (1) and Leaf (2)
let expectedParent: number = 0;
let expectedLeaf: number = 0;
let totalUpdates: number = 0;
// Snapshot of committed values before render to assert double-buffer isolation
let lastCommittedParent: number = 0;
let lastCommittedLeaf: number = 0;

// Keyed list reconciliation state
let currentKeys: number[] = [1, 2, 3];
let lastReconcileOk: boolean = true;

export function scheduleParentTransition(): void {
  if (totalUpdates >= 2) {
    return;
  }
  scheduleUpdateOnFiber(wl, 1, TransitionLane1, "add", 1);
  expectedParent += 1;
  totalUpdates += 1;
}

export function scheduleLeafSync(): void {
  if (totalUpdates >= 2) {
    return;
  }
  scheduleUpdateOnFiber(wl, 2, SyncLane, "add", 1);
  expectedLeaf += 1;
  totalUpdates += 1;
}

export function scheduleLeafTransition(): void {
  if (totalUpdates >= 2) {
    return;
  }
  scheduleUpdateOnFiber(wl, 2, TransitionLane1, "add", 1);
  expectedLeaf += 1;
  totalUpdates += 1;
}

export function startOrPreemptRender(): void {
  ensureWorkStartedOrInterrupted(wl);
}

export function stepUnitOfWork(): void {
  performUnitOfWorkStep(wl);
}

export function commitRenderedTree(): void {
  if (wl.renderPhase !== "readyToCommit") {
    return;
  }
  commitWorkLoop(wl);
  lastCommittedParent = wl.tree.current[1].memoizedValue;
  lastCommittedLeaf = wl.tree.current[2].memoizedValue;
}

function verifyKeyedReconcile(nextKeys: number[]): void {
  const res = reconcileKeyedChildren(currentKeys, nextKeys);
  // 1. Exact key order matches nextKeys
  let ok = res.children.length === nextKeys.length;
  for (let i = 0; i < res.children.length && ok; i++) {
    if (res.children[i].key !== nextKeys[i]) {
      ok = false;
    }
  }
  // 2. Every old key is either reused OR deleted, never both and never dropped
  for (let i = 0; i < currentKeys.length && ok; i++) {
    const k = currentKeys[i];
    let inNew = false;
    for (let j = 0; j < res.children.length; j++) {
      if (res.children[j].key === k && res.children[j].oldIndex === i) {
        inNew = true;
      }
    }
    let inDel = false;
    for (let j = 0; j < res.deletedKeys.length; j++) {
      if (res.deletedKeys[j] === k) {
        inDel = true;
      }
    }
    if (inNew === inDel) {
      ok = false;
    }
  }
  // 3. No unnecessary moves if nextKeys is identical to currentKeys
  if (ok && currentKeys.length === nextKeys.length) {
    let same = true;
    for (let i = 0; i < currentKeys.length; i++) {
      if (currentKeys[i] !== nextKeys[i]) same = false;
    }
    if (same && res.placedCount !== 0) {
      ok = false;
    }
  }
  // 4. Newly inserted keys always carry Placement
  for (let i = 0; i < res.children.length && ok; i++) {
    if (res.children[i].oldIndex === -1 && (res.children[i].flags & Placement) === 0) {
      ok = false;
    }
  }
  lastReconcileOk = lastReconcileOk && ok;
  currentKeys = nextKeys;
}

export function reconcileReorder(): void {
  verifyKeyedReconcile([3, 1, 2]);
}

export function reconcileInsertDelete(): void {
  verifyKeyedReconcile([2, 4]);
}

export function reconcileIdentity(): void {
  verifyKeyedReconcile([1, 2, 3]);
}

// --- Invariants ---

export function doubleBufferIsolation(): boolean {
  return (
    wl.tree.current[1].memoizedValue === lastCommittedParent &&
    wl.tree.current[2].memoizedValue === lastCommittedLeaf
  );
}

export function currentChildLanesSound(): boolean {
  return checkChildLanesSoundness(wl.tree.current);
}

export function wipChildLanesSoundWhenReady(): boolean {
  if (wl.renderPhase === "readyToCommit") {
    return (
      checkChildLanesSoundness(wl.tree.wip) &&
      checkSubtreeFlagsSoundness(wl.tree.wip, MutationMask)
    );
  }
  return true;
}

export function noLostUpdatesWhenIdle(): boolean {
  if (wl.renderPhase === "idle" && wl.root.pendingLanes === NoLanes) {
    return (
      wl.tree.current[1].memoizedValue === expectedParent &&
      wl.tree.current[2].memoizedValue === expectedLeaf
    );
  }
  return true;
}

export function rootPendingCoversFiberLanes(): boolean {
  const rootFiber = wl.tree.current[0];
  const treeLanes = rootFiber.lanes | rootFiber.childLanes;
  return (wl.root.pendingLanes & treeLanes) === treeLanes;
}

export function keyedReconciliationSound(): boolean {
  return lastReconcileOk;
}
