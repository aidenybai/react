/**
 * Layer 5 Spec — SSR / Fizz Streaming, Selective Hydration & Mismatch Recovery Verification
 *
 * Imports shared modules directly from:
 *   - ../core/lanes.ts
 *   - ../core/flags.ts
 *   - ../ssr/hydration.ts
 *
 * Verifies:
 *   - Shell-first streaming hydration: no boundary hydrates before root shell & its HTML chunk arrive
 *   - Selective hydration priority escalation: user interaction upgrades boundary to SyncHydrationLane
 *     and preempts untouched SelectiveHydrationLane boundaries
 *   - Discrete event replay completeness: queued events never replay while dehydrated, and once
 *     hydrated/client-rendered, ALL user events have been replayed without loss
 *   - Hydration mismatch recovery: ForceClientRender recovers cleanly with host DOM matching client
 */

import { ForceClientRender, NoFlags } from "../core/flags.ts";
import { NoLane, SyncHydrationLane } from "../core/lanes.ts";
import {
  createHydrationSystem,
  highestPendingHydrationLane,
  hydrateNextEligibleBoundary,
  hydrateRootShell,
  type HydrationSystemState,
  streamBoundaryHtml,
  userInteractWithBoundary,
} from "../ssr/hydration.ts";

let sys: HydrationSystemState = createHydrationSystem();

export function hydrateShell(): void {
  hydrateRootShell(sys);
}

export function arriveChunk0(): void {
  streamBoundaryHtml(sys, 0);
}

export function arriveChunk1(): void {
  streamBoundaryHtml(sys, 1);
}

export function clickBoundary0(): void {
  userInteractWithBoundary(sys, 0);
}

export function clickBoundary1(): void {
  userInteractWithBoundary(sys, 1);
}

export function hydrateNextClean(): void {
  hydrateNextEligibleBoundary(sys, false);
}

export function hydrateNextWithMismatch(): void {
  hydrateNextEligibleBoundary(sys, true);
}

// --- Invariants ---

export function shellFirstAndStreamBeforeHydrate(): boolean {
  if (sys.hydratedBeforeStreamObserved) {
    return false;
  }
  if (!sys.shellHydrated) {
    for (let i = 0; i < sys.boundaries.length; i++) {
      if (sys.boundaries[i].hydrationState !== "dehydrated") {
        return false;
      }
    }
  }
  for (let i = 0; i < sys.boundaries.length; i++) {
    const b = sys.boundaries[i];
    if (b.hydrationState !== "dehydrated" && b.streamState !== "htmlArrived") {
      return false;
    }
  }
  return true;
}

export function selectiveHydrationPrioritySound(): boolean {
  if (!sys.priorityEscalationRespected) {
    return false;
  }
  // If any ready dehydrated boundary has queued events, SyncHydrationLane MUST be highest pending lane
  let hasUrgentReady = false;
  for (let i = 0; i < sys.boundaries.length; i++) {
    const b = sys.boundaries[i];
    if (b.hydrationState === "dehydrated" && b.streamState === "htmlArrived" && b.queuedEvents > 0) {
      hasUrgentReady = true;
    }
  }
  if (hasUrgentReady && sys.shellHydrated) {
    return highestPendingHydrationLane(sys) === SyncHydrationLane;
  }
  return true;
}

export function eventReplayCompleteness(): boolean {
  if (sys.prematureReplayObserved) {
    return false;
  }
  for (let i = 0; i < sys.boundaries.length; i++) {
    const b = sys.boundaries[i];
    if (b.queuedEvents + b.replayedEvents !== b.totalUserEvents) {
      return false;
    }
    if (b.hydrationState === "dehydrated" && b.replayedEvents !== 0) {
      return false;
    }
    if (b.hydrationState !== "dehydrated" && b.queuedEvents !== 0) {
      return false;
    }
  }
  return true;
}

export function mismatchRecoverySound(): boolean {
  for (let i = 0; i < sys.boundaries.length; i++) {
    const b = sys.boundaries[i];
    if (b.hydrationState === "clientRendered") {
      if ((b.flags & ForceClientRender) === NoFlags || !b.domMatchesClient || b.lane !== NoLane) {
        return false;
      }
    }
    if (b.hydrationState === "hydrated") {
      if (!b.domMatchesClient || b.lane !== NoLane) {
        return false;
      }
    }
  }
  return true;
}
