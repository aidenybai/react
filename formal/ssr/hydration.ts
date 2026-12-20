/**
 * Layer 5 — Shared SSR / Fizz Streaming, Selective Hydration & Mismatch Recovery
 *
 * Imports Layer 0:
 *   - ../core/lanes.ts
 *   - ../core/flags.ts
 *
 * Single source of truth mirrored from:
 *   packages/react-reconciler/src/ReactFiberHydrationContext.js
 *   packages/react-reconciler/src/ReactFiberShellHydration.js
 *   packages/react-dom-bindings/src/events/ReactDOMEventReplaying.js
 */

import { type Flags, ForceClientRender, Hydrating, NoFlags } from "../core/flags.ts";
import {
  getHighestPriorityLane,
  type Lane,
  type Lanes,
  NoLane,
  NoLanes,
  SelectiveHydrationLane,
  SyncHydrationLane,
} from "../core/lanes.ts";

export type StreamState = "streaming" | "htmlArrived";
export type BoundaryHydrationState = "dehydrated" | "hydrated" | "clientRendered";

export interface StreamingBoundary {
  id: number;
  streamState: StreamState;
  hydrationState: BoundaryHydrationState;
  lane: Lane;
  flags: Flags;
  queuedEvents: number;
  replayedEvents: number;
  totalUserEvents: number;
  domMatchesClient: boolean;
}

export interface HydrationSystemState {
  shellHydrated: boolean;
  boundaries: StreamingBoundary[];
  pendingHydrationLanes: Lanes;
  priorityEscalationRespected: boolean;
  prematureReplayObserved: boolean;
  hydratedBeforeStreamObserved: boolean;
}

export function createHydrationSystem(): HydrationSystemState {
  return {
    shellHydrated: false,
    boundaries: [
      {
        id: 0,
        streamState: "streaming",
        hydrationState: "dehydrated",
        lane: SelectiveHydrationLane,
        flags: Hydrating,
        queuedEvents: 0,
        replayedEvents: 0,
        totalUserEvents: 0,
        domMatchesClient: false,
      },
      {
        id: 1,
        streamState: "streaming",
        hydrationState: "dehydrated",
        lane: SelectiveHydrationLane,
        flags: Hydrating,
        queuedEvents: 0,
        replayedEvents: 0,
        totalUserEvents: 0,
        domMatchesClient: false,
      },
    ],
    pendingHydrationLanes: SyncHydrationLane,
    priorityEscalationRespected: true,
    prematureReplayObserved: false,
    hydratedBeforeStreamObserved: false,
  };
}

export function hydrateRootShell(sys: HydrationSystemState): void {
  if (sys.shellHydrated) {
    return;
  }
  sys.shellHydrated = true;
  recomputeHydrationLanes(sys);
}

/**
 * Fizz streams a Suspense boundary's completed HTML segment to the client.
 */
export function streamBoundaryHtml(sys: HydrationSystemState, id: number): void {
  const b = sys.boundaries[id];
  if (b.streamState === "htmlArrived") {
    return;
  }
  b.streamState = "htmlArrived";
  recomputeHydrationLanes(sys);
}

/**
 * User clicks/interacts inside a dehydrated Suspense boundary:
 * Mirrors ReactDOMEventReplaying.js — queues discrete event and upgrades that boundary's
 * hydration lane from SelectiveHydrationLane to SyncHydrationLane!
 */
export function userInteractWithBoundary(sys: HydrationSystemState, id: number): void {
  const b = sys.boundaries[id];
  if (b.totalUserEvents >= 2) {
    return;
  }
  b.totalUserEvents += 1;
  if (b.hydrationState === "dehydrated") {
    b.queuedEvents += 1;
    b.lane = SyncHydrationLane;
    recomputeHydrationLanes(sys);
  } else {
    // Already hydrated or client-rendered: event dispatches immediately
    b.replayedEvents += 1;
  }
}

/**
 * Picks the highest-priority eligible dehydrated boundary whose HTML has arrived
 * (after shellHydrated) and hydrates it cleanly or recovers from a mismatch via ForceClientRender.
 */
export function hydrateNextEligibleBoundary(
  sys: HydrationSystemState,
  simulateMismatch: boolean,
): void {
  if (!sys.shellHydrated) {
    return;
  }

  // Select highest-priority ready dehydrated boundary (SyncHydrationLane < SelectiveHydrationLane)
  let chosenIdx = -1;
  for (let i = 0; i < sys.boundaries.length; i++) {
    const b = sys.boundaries[i];
    if (b.hydrationState === "dehydrated" && b.streamState === "htmlArrived") {
      if (chosenIdx === -1 || b.lane < sys.boundaries[chosenIdx].lane) {
        chosenIdx = i;
      }
    }
  }
  if (chosenIdx === -1) {
    return;
  }

  const chosen = sys.boundaries[chosenIdx];
  // Verify priority invariant: no other ready dehydrated boundary has strictly higher priority
  for (let i = 0; i < sys.boundaries.length; i++) {
    const other = sys.boundaries[i];
    if (
      other.hydrationState === "dehydrated" &&
      other.streamState === "htmlArrived" &&
      other.lane < chosen.lane
    ) {
      sys.priorityEscalationRespected = false;
    }
  }

  if (chosen.streamState !== "htmlArrived") {
    sys.hydratedBeforeStreamObserved = true;
  }

  if (simulateMismatch) {
    // Mirrors ReactFiberHydrationContext mismatch -> ForceClientRender fallback
    chosen.flags = (chosen.flags & ~Hydrating) | ForceClientRender;
    chosen.hydrationState = "clientRendered";
    chosen.domMatchesClient = true;
  } else {
    chosen.flags = NoFlags;
    chosen.hydrationState = "hydrated";
    chosen.domMatchesClient = true;
  }

  chosen.lane = NoLane;
  // Replay all queued discrete events now that boundary is interactive
  chosen.replayedEvents += chosen.queuedEvents;
  chosen.queuedEvents = 0;
  recomputeHydrationLanes(sys);
}

function recomputeHydrationLanes(sys: HydrationSystemState): void {
  let lanes: Lanes = sys.shellHydrated ? NoLanes : SyncHydrationLane;
  for (let i = 0; i < sys.boundaries.length; i++) {
    const b = sys.boundaries[i];
    if (b.hydrationState === "dehydrated" && b.streamState === "htmlArrived") {
      lanes |= b.lane;
    }
  }
  sys.pendingHydrationLanes = lanes;
}

export function highestPendingHydrationLane(sys: HydrationSystemState): Lane {
  return getHighestPriorityLane(sys.pendingHydrationLanes);
}
