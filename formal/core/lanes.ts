/**
 * Layer 0 — Canonical React Fiber Lanes & Bitmask Algebra
 *
 * Single source of truth mirrored from:
 *   packages/react-reconciler/src/ReactFiberLane.js
 *
 * Imported by Layers 1–5, all subsystem specs, and the unified system spec.
 */

export type Lanes = number;
export type Lane = number;

export const TotalLanes = 31;

export const NoLanes: Lanes = 0b0000000000000000000000000000000;
export const NoLane: Lane = 0b0000000000000000000000000000000;

export const SyncHydrationLane: Lane = 0b0000000000000000000000000000001;
export const SyncLane: Lane = 0b0000000000000000000000000000010;
export const SyncLaneIndex = 1;

export const InputContinuousHydrationLane: Lane = 0b0000000000000000000000000000100;
export const InputContinuousLane: Lane = 0b0000000000000000000000000001000;

export const DefaultHydrationLane: Lane = 0b0000000000000000000000000010000;
export const DefaultLane: Lane = 0b0000000000000000000000000100000;

export const SyncUpdateLanes: Lanes = SyncLane | InputContinuousLane | DefaultLane;

export const GestureLane: Lane = 0b0000000000000000000000001000000;

export const TransitionHydrationLane: Lane = 0b0000000000000000000000010000000;
export const TransitionLanes: Lanes = 0b0000000001111111111111100000000;
export const TransitionLane1: Lane = 0b0000000000000000000000100000000;
export const TransitionLane2: Lane = 0b0000000000000000000001000000000;
export const TransitionLane3: Lane = 0b0000000000000000000010000000000;
export const TransitionLane4: Lane = 0b0000000000000000000100000000000;
export const TransitionLane5: Lane = 0b0000000000000000001000000000000;
export const TransitionLane6: Lane = 0b0000000000000000010000000000000;
export const TransitionLane7: Lane = 0b0000000000000000100000000000000;
export const TransitionLane8: Lane = 0b0000000000000001000000000000000;
export const TransitionLane9: Lane = 0b0000000000000010000000000000000;
export const TransitionLane10: Lane = 0b0000000000000100000000000000000;
export const TransitionLane11: Lane = 0b0000000000001000000000000000000;
export const TransitionLane12: Lane = 0b0000000000010000000000000000000;
export const TransitionLane13: Lane = 0b0000000000100000000000000000000;
export const TransitionLane14: Lane = 0b0000000001000000000000000000000;

export const SomeTransitionLane: Lane = TransitionLane1;

export const TransitionUpdateLanes: Lanes =
  TransitionLane1 |
  TransitionLane2 |
  TransitionLane3 |
  TransitionLane4 |
  TransitionLane5 |
  TransitionLane6 |
  TransitionLane7 |
  TransitionLane8 |
  TransitionLane9 |
  TransitionLane10;

export const TransitionDeferredLanes: Lanes =
  TransitionLane11 | TransitionLane12 | TransitionLane13 | TransitionLane14;

export const RetryLanes: Lanes = 0b0000011110000000000000000000000;
export const RetryLane1: Lane = 0b0000000010000000000000000000000;
export const RetryLane2: Lane = 0b0000000100000000000000000000000;
export const RetryLane3: Lane = 0b0000001000000000000000000000000;
export const RetryLane4: Lane = 0b0000010000000000000000000000000;
export const SomeRetryLane: Lane = RetryLane1;

export const SelectiveHydrationLane: Lane = 0b0000100000000000000000000000000;
export const NonIdleLanes: Lanes = 0b0000111111111111111111111111111;

export const IdleHydrationLane: Lane = 0b0001000000000000000000000000000;
export const IdleLane: Lane = 0b0010000000000000000000000000000;

export const OffscreenLane: Lane = 0b0100000000000000000000000000000;
export const DeferredLane: Lane = 0b1000000000000000000000000000000;

export const UpdateLanes: Lanes =
  SyncLane | InputContinuousLane | DefaultLane | TransitionUpdateLanes;

export const HydrationLanes: Lanes =
  SyncHydrationLane |
  InputContinuousHydrationLane |
  DefaultHydrationLane |
  TransitionHydrationLane |
  SelectiveHydrationLane |
  IdleHydrationLane;

export const AllValidLanes: Lanes = NonIdleLanes | IdleHydrationLane | IdleLane | OffscreenLane | DeferredLane;

export const NoTimestamp = -1;

// Pure bitwise lane algebra — verbatim from ReactFiberLane.js
export function getHighestPriorityLane(lanes: Lanes): Lane {
  return lanes & -lanes;
}

export function includesSomeLane(a: Lanes, b: Lanes): boolean {
  return (a & b) !== NoLanes;
}

export function isSubsetOfLanes(set: Lanes, subset: Lanes): boolean {
  return (set & subset) === subset;
}

export function mergeLanes(a: Lanes, b: Lanes): Lanes {
  return a | b;
}

export function removeLanes(set: Lanes, subset: Lanes): Lanes {
  return set & ~subset;
}

export function intersectLanes(a: Lanes, b: Lanes): Lanes {
  return a & b;
}

export function higherPriorityLane(a: Lane, b: Lane): Lane {
  return a !== NoLane && a < b ? a : b;
}

export function includesSyncLane(lanes: Lanes): boolean {
  return (lanes & (SyncLane | SyncHydrationLane)) !== NoLanes;
}

export function includesNonIdleWork(lanes: Lanes): boolean {
  return (lanes & NonIdleLanes) !== NoLanes;
}

export function includesOnlyRetries(lanes: Lanes): boolean {
  return (lanes & RetryLanes) === lanes;
}

export function includesOnlyTransitions(lanes: Lanes): boolean {
  return (lanes & TransitionLanes) === lanes;
}

export function includesTransitionLane(lanes: Lanes): boolean {
  return (lanes & TransitionLanes) !== NoLanes;
}

export function includesRetryLane(lanes: Lanes): boolean {
  return (lanes & RetryLanes) !== NoLanes;
}

export function includesOnlyHydrationLanes(lanes: Lanes): boolean {
  return (lanes & HydrationLanes) === lanes;
}

export function includesBlockingLane(lanes: Lanes): boolean {
  const SyncDefaultLanes =
    SyncHydrationLane |
    SyncLane |
    InputContinuousHydrationLane |
    InputContinuousLane |
    DefaultHydrationLane |
    DefaultLane |
    GestureLane;
  return (lanes & SyncDefaultLanes) !== NoLanes;
}

export function isTransitionLane(lane: Lane): boolean {
  return (lane & TransitionLanes) !== NoLanes;
}

/**
 * Mirrors getHighestPriorityLanes in ReactFiberLane.js:178–242.
 */
export function getHighestPriorityLanes(lanes: Lanes): Lanes {
  const pendingSyncLanes = lanes & SyncUpdateLanes;
  if (pendingSyncLanes !== 0) {
    return pendingSyncLanes;
  }
  const highest = getHighestPriorityLane(lanes);
  if (highest === NoLane) {
    return NoLanes;
  }
  if ((highest & TransitionDeferredLanes) !== NoLanes) {
    return lanes & TransitionDeferredLanes;
  }
  if ((highest & RetryLanes) !== NoLanes) {
    return lanes & RetryLanes;
  }
  if (highest === DeferredLane) {
    return NoLanes;
  }
  return highest;
}

/**
 * Canonical Root lane state shared across Layer 0, Layer 2, Layer 3, Layer 5, and unified specs.
 * Mirrors FiberRoot lane fields from ReactFiberRoot.js / ReactFiberLane.js.
 */
export interface RootLaneState {
  pendingLanes: Lanes;
  suspendedLanes: Lanes;
  pingedLanes: Lanes;
  warmLanes: Lanes;
  expiredLanes: Lanes;
  entangledLanes: Lanes;
  /** Compact entanglement mask for transition/update lanes (lane bit -> entangled mask). */
  entanglementMask: Lanes;
}

export function createRootLaneState(): RootLaneState {
  return {
    pendingLanes: NoLanes,
    suspendedLanes: NoLanes,
    pingedLanes: NoLanes,
    warmLanes: NoLanes,
    expiredLanes: NoLanes,
    entangledLanes: NoLanes,
    entanglementMask: NoLanes,
  };
}

/**
 * Mirrors getNextLanes in ReactFiberLane.js:244–356.
 */
export function getNextLanes(
  root: RootLaneState,
  wipLanes: Lanes,
  rootHasPendingCommit: boolean = false,
): Lanes {
  const pendingLanes = root.pendingLanes;
  if (pendingLanes === NoLanes) {
    return NoLanes;
  }

  let nextLanes: Lanes = NoLanes;
  const suspendedLanes = root.suspendedLanes;
  const pingedLanes = root.pingedLanes;
  const warmLanes = root.warmLanes;

  const nonIdlePendingLanes = pendingLanes & NonIdleLanes;
  if (nonIdlePendingLanes !== NoLanes) {
    const nonIdleUnblockedLanes = nonIdlePendingLanes & ~suspendedLanes;
    if (nonIdleUnblockedLanes !== NoLanes) {
      nextLanes = getHighestPriorityLanes(nonIdleUnblockedLanes);
    } else {
      const nonIdlePingedLanes = nonIdlePendingLanes & pingedLanes;
      if (nonIdlePingedLanes !== NoLanes) {
        nextLanes = getHighestPriorityLanes(nonIdlePingedLanes);
      } else if (!rootHasPendingCommit) {
        const lanesToPrewarm = nonIdlePendingLanes & ~warmLanes;
        if (lanesToPrewarm !== NoLanes) {
          nextLanes = getHighestPriorityLanes(lanesToPrewarm);
        }
      }
    }
  } else {
    const unblockedLanes = pendingLanes & ~suspendedLanes;
    if (unblockedLanes !== NoLanes) {
      nextLanes = getHighestPriorityLanes(unblockedLanes);
    } else if (pingedLanes !== NoLanes) {
      nextLanes = getHighestPriorityLanes(pingedLanes);
    } else if (!rootHasPendingCommit) {
      const lanesToPrewarm = pendingLanes & ~warmLanes;
      if (lanesToPrewarm !== NoLanes) {
        nextLanes = getHighestPriorityLanes(lanesToPrewarm);
      }
    }
  }

  if (nextLanes === NoLanes) {
    return NoLanes;
  }

  if (
    wipLanes !== NoLanes &&
    wipLanes !== nextLanes &&
    (wipLanes & suspendedLanes) === NoLanes
  ) {
    const nextLane = getHighestPriorityLane(nextLanes);
    const wipLane = getHighestPriorityLane(wipLanes);
    if (
      nextLane >= wipLane ||
      (nextLane === DefaultLane && (wipLane & TransitionLanes) !== NoLanes)
    ) {
      return wipLanes;
    }
  }

  return nextLanes;
}

/**
 * Mirrors getEntangledLanes in ReactFiberLane.js:422–470.
 * Note: ReactFiberLane.js:430 currently has a real no-op bug:
 *   `entangledLanes |= entangledLanes & DefaultLane;`
 * whereas the intended entanglement with pending DefaultLane is
 *   `entangledLanes |= root.pendingLanes & DefaultLane;`.
 */
export function getEntangledLanes(root: RootLaneState, renderLanes: Lanes): Lanes {
  let entangledLanes = renderLanes;
  if ((entangledLanes & root.entangledLanes) !== NoLanes) {
    entangledLanes |= root.entanglementMask & root.pendingLanes;
  }
  return entangledLanes;
}

/**
 * Mirrors markRootUpdated in ReactFiberLane.js:906–931.
 */
export function markRootUpdated(root: RootLaneState, updateLane: Lane): void {
  root.pendingLanes |= updateLane;
  if (updateLane !== IdleLane) {
    root.suspendedLanes = NoLanes;
    root.pingedLanes = NoLanes;
    root.warmLanes = NoLanes;
  }
}

/**
 * Mirrors markRootSuspended in ReactFiberLane.js:933–977.
 */
export function markRootSuspended(
  root: RootLaneState,
  suspendedLanes: Lanes,
  didAttemptEntireTree: boolean = true,
): void {
  root.suspendedLanes |= suspendedLanes & root.pendingLanes;
  root.pingedLanes &= ~suspendedLanes;
  if (didAttemptEntireTree) {
    root.warmLanes |= suspendedLanes & root.pendingLanes;
  }
}

/**
 * Mirrors markRootPinged in ReactFiberLane.js:979–984.
 */
export function markRootPinged(root: RootLaneState, pingedLanes: Lanes): void {
  root.pingedLanes |= root.suspendedLanes & pingedLanes;
  root.warmLanes &= ~pingedLanes;
}

/**
 * Mirrors markRootEntangled in ReactFiberLane.js:1165–1194.
 */
export function markRootEntangled(root: RootLaneState, entangledLanes: Lanes): void {
  const active = entangledLanes & root.pendingLanes;
  if (active !== NoLanes) {
    root.entangledLanes |= active;
    root.entanglementMask |= active;
  }
}

/**
 * Mirrors markStarvedLanesAsExpired in ReactFiberLane.js:536–584.
 * Non-idle, unblocked (or pinged) pending lanes except RetryLanes can expire.
 */
export function markLaneExpired(root: RootLaneState, lane: Lane): void {
  const eligible = root.pendingLanes & NonIdleLanes & ~RetryLanes;
  const unblockedOrPinged = (eligible & ~root.suspendedLanes) | (eligible & root.pingedLanes);
  if ((unblockedOrPinged & lane) !== NoLanes) {
    root.expiredLanes |= lane;
  }
}

/**
 * Mirrors markRootFinished in ReactFiberLane.js:993–1025.
 */
export function markRootFinished(root: RootLaneState, remainingLanes: Lanes): void {
  root.pendingLanes = remainingLanes;
  root.suspendedLanes = NoLanes;
  root.pingedLanes = NoLanes;
  root.warmLanes = NoLanes;
  root.expiredLanes &= remainingLanes;
  root.entangledLanes &= remainingLanes;
  root.entanglementMask &= remainingLanes;
}
