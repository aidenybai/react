/**
 * Layer 0 Real-React Spec — Direct Formalization of `packages/react-reconciler/src/ReactFiberLane.js`
 *
 * Exercises React's actual lane scheduler functions:
 *   - getNextLanes, getNextLanesToFlushSync, getEntangledLanes
 *   - markRootUpdated, markRootSuspended, markRootPinged, markRootFinished
 *   - markRootEntangled, markStarvedLanesAsExpired, getHighestPriorityLane
 */

import {
  createLaneRootState,
  getEntangledLanes,
  getHighestPriorityLane,
  getNextLanes,
  getNextLanesToFlushSync,
  IdleLane,
  includesNonIdleWork,
  isSubsetOfLanes,
  markRootEntangled,
  markRootFinished,
  markRootPinged,
  markRootSuspended,
  markRootUpdated,
  markStarvedLanesAsExpired,
  NoLane,
  NoLanes,
  SomeRetryLane,
  SomeTransitionLane,
  SyncLane,
} from "../lib/lanes-imports.ts";
import type { LaneRootState } from "../lib/types.ts";

const TRANSITION_LANE_2 = SomeTransitionLane << 1;
const STARVATION_ADVANCE_MS = 6000; // Exceeds transitionLaneExpirationMs (5000ms)

let root: LaneRootState = createLaneRootState();
let wipLanes: number = NoLanes;
let wipEntangledAtStart: number = NoLanes;
let currentTime: number = 0;

export function scheduleSync(): void {
  markRootUpdated(root, SyncLane);
}

export function scheduleTransition1(): void {
  markRootUpdated(root, SomeTransitionLane);
}

export function scheduleEntangledTransition2(): void {
  markRootUpdated(root, TRANSITION_LANE_2);
  if (isSubsetOfLanes(root.pendingLanes, SomeTransitionLane)) {
    markRootEntangled(root, SomeTransitionLane | TRANSITION_LANE_2);
  }
}

export function scheduleIdle(): void {
  markRootUpdated(root, IdleLane);
}

export function beginRender(): void {
  const next = getNextLanes(root, wipLanes, false);
  if (next === NoLanes) {
    return;
  }
  const entangled = getEntangledLanes(root, next);
  wipLanes = entangled;
  wipEntangledAtStart = (entangled & root.entangledLanes) !== NoLanes ? entangled : NoLanes;
}

export function suspendWip(): void {
  if (wipLanes === NoLanes) {
    return;
  }
  markRootSuspended(root, wipLanes, NoLanes, NoLane, true);
  wipLanes = NoLanes;
  wipEntangledAtStart = NoLanes;
}

export function pingSuspended(): void {
  if (root.suspendedLanes === NoLanes) {
    return;
  }
  markRootPinged(root, getHighestPriorityLane(root.suspendedLanes));
}

export function advanceClockAndExpireStarved(): void {
  markStarvedLanesAsExpired(root, currentTime);
  if (currentTime === 0) {
    currentTime = STARVATION_ADVANCE_MS;
  }
}

export function finishWip(): void {
  if (wipLanes === NoLanes) {
    return;
  }
  const remaining = root.pendingLanes & ~wipLanes;
  markRootFinished(root, wipLanes, wipLanes, remaining, NoLane, NoLanes, NoLanes);
  wipLanes = NoLanes;
  wipEntangledAtStart = NoLanes;
}

// --- Invariants ---

export function rootLaneLatticeSound(): boolean {
  // ReactFiberLane.js:1030–1040 (BUG-1) leaves committed lanes in surviving entanglements[i],
  // which can resurrect a committed lane into suspendedLanes when entangled.
  return (
    isSubsetOfLanes(root.suspendedLanes, root.pingedLanes) &&
    isSubsetOfLanes(root.pendingLanes, root.expiredLanes) &&
    isSubsetOfLanes(root.pendingLanes, root.entangledLanes) &&
    (root.expiredLanes & (IdleLane | SomeRetryLane)) === NoLanes &&
    (root.entangledLanes !== NoLanes || isSubsetOfLanes(root.pendingLanes, root.suspendedLanes))
  );
}

export function highestLaneSingleBit(): boolean {
  const highest = getHighestPriorityLane(root.pendingLanes);
  if (root.pendingLanes === NoLanes) {
    return highest === NoLane;
  }
  return highest !== NoLane && (highest & (highest - 1)) === 0 && (root.pendingLanes & highest) === highest;
}

export function nonIdlePrecedesIdle(): boolean {
  const next = getNextLanes(root, NoLanes, false);
  if (includesNonIdleWork(root.pendingLanes) && next !== NoLanes) {
    return (next & IdleLane) === NoLanes;
  }
  return true;
}

export function flushSyncIncludesSyncLane(): boolean {
  const syncBatch = getNextLanesToFlushSync(root, NoLanes);
  return syncBatch === NoLanes || (syncBatch & SyncLane) === SyncLane;
}

export function entanglementClosedAtRenderStart(): boolean {
  if (wipLanes === NoLanes) {
    return wipEntangledAtStart === NoLanes;
  }
  return isSubsetOfLanes(wipLanes, wipEntangledAtStart);
}
