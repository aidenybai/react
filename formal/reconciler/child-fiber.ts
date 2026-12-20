/**
 * Layer 2 — Shared Keyed Child Reconciliation (`ReactChildFiber.reconcileChildrenArray`)
 *
 * Imports Layer 0:
 *   - ../core/flags.ts
 *
 * Single source of truth mirrored from:
 *   packages/react-reconciler/src/ReactChildFiber.js (reconcileChildrenArray, placeChild)
 *
 * Implements the exact two-pass keyed diff:
 *   Pass 1: Lockstep prefix scan while oldKey === newKey (reused in place, no Placement).
 *   Pass 2: Map remaining old fibers by key -> match new children, track `lastPlacedIndex`
 *           monotonically (if oldIndex < lastPlacedIndex -> mark Placement move; else advance
 *           lastPlacedIndex), and mark unmatched old fibers for ChildDeletion.
 */

import { ChildDeletion, type Flags, NoFlags, Placement } from "../core/flags.ts";

export interface ReconciledChild {
  key: number;
  oldIndex: number; // -1 if newly mounted
  flags: Flags;
}

export interface ReconcileArrayResult {
  children: ReconciledChild[];
  deletedKeys: number[];
  parentFlags: Flags;
  lastPlacedIndex: number;
  reusedCount: number;
  placedCount: number;
}

export function reconcileKeyedChildren(
  oldKeys: number[],
  newKeys: number[],
): ReconcileArrayResult {
  const children: ReconciledChild[] = [];
  let lastPlacedIndex = 0;
  let newIdx = 0;
  let oldIdx = 0;
  let reusedCount = 0;
  let placedCount = 0;
  let parentFlags: Flags = NoFlags;

  // Pass 1: Lockstep prefix scan (ReactChildFiber.js:814–845)
  while (oldIdx < oldKeys.length && newIdx < newKeys.length) {
    if (oldKeys[oldIdx] !== newKeys[newIdx]) {
      break;
    }
    children.push({
      key: newKeys[newIdx],
      oldIndex: oldIdx,
      flags: NoFlags,
    });
    lastPlacedIndex = oldIdx;
    reusedCount += 1;
    oldIdx += 1;
    newIdx += 1;
  }

  // Fast path: all new children matched -> delete remaining old children
  if (newIdx === newKeys.length) {
    const deletedKeys: number[] = [];
    for (let i = oldIdx; i < oldKeys.length; i++) {
      deletedKeys.push(oldKeys[i]);
      parentFlags |= ChildDeletion;
    }
    return {
      children,
      deletedKeys,
      parentFlags,
      lastPlacedIndex,
      reusedCount,
      placedCount,
    };
  }

  // Fast path: old children exhausted -> insert remaining new children
  if (oldIdx === oldKeys.length) {
    for (let i = newIdx; i < newKeys.length; i++) {
      children.push({
        key: newKeys[i],
        oldIndex: -1,
        flags: Placement,
      });
      placedCount += 1;
    }
    return {
      children,
      deletedKeys: [],
      parentFlags,
      lastPlacedIndex,
      reusedCount,
      placedCount,
    };
  }

  // Pass 2: Remaining old children keyed lookup + lastPlacedIndex monotonicity
  const remainingOldUsed: boolean[] = [];
  for (let i = 0; i < oldKeys.length; i++) {
    remainingOldUsed.push(i < oldIdx);
  }

  for (let i = newIdx; i < newKeys.length; i++) {
    const key = newKeys[i];
    let matchedOldIdx = -1;
    for (let j = oldIdx; j < oldKeys.length; j++) {
      if (!remainingOldUsed[j] && oldKeys[j] === key) {
        matchedOldIdx = j;
        break;
      }
    }

    if (matchedOldIdx !== -1) {
      remainingOldUsed[matchedOldIdx] = true;
      reusedCount += 1;
      // Mirrors placeChild (ReactChildFiber.js:356–375)
      if (matchedOldIdx < lastPlacedIndex) {
        children.push({
          key,
          oldIndex: matchedOldIdx,
          flags: Placement,
        });
        placedCount += 1;
      } else {
        lastPlacedIndex = matchedOldIdx;
        children.push({
          key,
          oldIndex: matchedOldIdx,
          flags: NoFlags,
        });
      }
    } else {
      children.push({
        key,
        oldIndex: -1,
        flags: Placement,
      });
      placedCount += 1;
    }
  }

  const deletedKeys: number[] = [];
  for (let j = oldIdx; j < oldKeys.length; j++) {
    if (!remainingOldUsed[j]) {
      deletedKeys.push(oldKeys[j]);
      parentFlags |= ChildDeletion;
    }
  }

  return {
    children,
    deletedKeys,
    parentFlags,
    lastPlacedIndex,
    reusedCount,
    placedCount,
  };
}
