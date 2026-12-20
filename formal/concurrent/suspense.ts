/**
 * Layer 3 — Shared Suspense / use() Ping-Retry & Activity (Offscreen) Primitives
 *
 * Imports Layer 0:
 *   - ../core/lanes.ts
 *   - ../core/flags.ts
 *
 * Single source of truth mirrored from:
 *   packages/react-reconciler/src/ReactFiberSuspenseComponent.js
 *   packages/react-reconciler/src/ReactFiberOffscreenComponent.js
 *   packages/react-reconciler/src/ReactFiberThrow.js
 */

import { DidCapture, type Flags, NoFlags, ShouldCapture, Visibility } from "../core/flags.ts";
import {
  includesBlockingLane,
  type Lane,
  type Lanes,
  markRootPinged,
  markRootSuspended,
  markRootUpdated,
  NoLane,
  RetryLane1,
  type RootLaneState,
} from "../core/lanes.ts";

export type SuspenseStatus = "resolved" | "suspended" | "fallback";

export interface SuspenseBoundaryState {
  status: SuspenseStatus;
  resourceReady: boolean;
  pingAttached: boolean;
  suspendedLane: Lane;
  flags: Flags;
  committedContentVisible: boolean;
}

export function createSuspenseBoundary(initiallyReady: boolean = true): SuspenseBoundaryState {
  return {
    status: initiallyReady ? "resolved" : "fallback",
    resourceReady: initiallyReady,
    pingAttached: false,
    suspendedLane: NoLane,
    flags: NoFlags,
    committedContentVisible: initiallyReady,
  };
}

/**
 * Mirrors Suspense render attempt & throwException wakeable handling (ReactFiberThrow.js:256–350).
 * - If resource is ready: resolves boundary cleanly and commits primary content.
 * - If resource is pending:
 *   - For non-blocking transition when content was already visible: suspends root & attaches ping
 *     (avoiding tearing back to fallback!).
 *   - For blocking/initial mount (or shell fallback): unwinds with ShouldCapture -> DidCapture
 *     and commits fallback + attaches retry listener.
 */
export function attemptSuspenseRender(
  boundary: SuspenseBoundaryState,
  root: RootLaneState,
  renderLanes: Lanes,
): boolean {
  if (boundary.resourceReady) {
    boundary.status = "resolved";
    boundary.pingAttached = false;
    boundary.suspendedLane = NoLane;
    boundary.flags = boundary.flags & ~(ShouldCapture | DidCapture);
    boundary.committedContentVisible = true;
    return true;
  }

  boundary.pingAttached = true;
  if (!includesBlockingLane(renderLanes) && boundary.committedContentVisible) {
    // Keep existing visible content while transition suspends, waiting for ping
    boundary.status = "suspended";
    boundary.suspendedLane = renderLanes;
    markRootSuspended(root, renderLanes, true);
    return false;
  }

  // Fallback commit path (ShouldCapture -> unwind -> DidCapture)
  boundary.flags = (boundary.flags & ~ShouldCapture) | DidCapture;
  boundary.status = "fallback";
  boundary.suspendedLane = RetryLane1;
  boundary.committedContentVisible = false;
  return false;
}

/**
 * Mirrors pingSuspendedRoot / retryTimedOutBoundary when the wakeable resolves.
 */
export function resolveWakeableAndPing(
  boundary: SuspenseBoundaryState,
  root: RootLaneState,
): void {
  boundary.resourceReady = true;
  if (!boundary.pingAttached) {
    return;
  }
  if (boundary.status === "suspended" && boundary.suspendedLane !== NoLane) {
    markRootPinged(root, boundary.suspendedLane);
  } else if (boundary.status === "fallback") {
    markRootUpdated(root, RetryLane1);
  }
  boundary.pingAttached = false;
}

// --- Activity / Offscreen Component (ReactFiberOffscreenComponent.js) ---

export type ActivityMode = "visible" | "hidden";

export interface ActivityBoundaryState {
  mode: ActivityMode;
  preservedState: number;
  deferredUpdates: number;
  effectsActive: boolean;
  flags: Flags;
}

export function createActivityBoundary(initialState: number = 0): ActivityBoundaryState {
  return {
    mode: "visible",
    preservedState: initialState,
    deferredUpdates: 0,
    effectsActive: true,
    flags: NoFlags,
  };
}

/**
 * Mirrors Offscreen/Activity visibility toggle:
 * - Hiding detaches effects (`effectsActive = false`) while preserving component state.
 * - Revealing reconnects effects (`effectsActive = true`) and flushes any deferred hidden updates.
 */
export function setActivityMode(activity: ActivityBoundaryState, nextMode: ActivityMode): void {
  if (activity.mode === nextMode) {
    return;
  }
  activity.mode = nextMode;
  activity.flags |= Visibility;
  if (nextMode === "hidden") {
    activity.effectsActive = false;
  } else {
    activity.preservedState += activity.deferredUpdates;
    activity.deferredUpdates = 0;
    activity.effectsActive = true;
  }
}

export function updateActivityState(activity: ActivityBoundaryState, delta: number): void {
  if (activity.mode === "visible") {
    activity.preservedState += delta;
  } else {
    // Hidden Activity defers work at OffscreenLane without losing it
    activity.deferredUpdates += delta;
  }
}
