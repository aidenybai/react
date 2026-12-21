/**
 * Shared Real-React Import Hub — Lanes, Flags & WorkTags
 *
 * Directly re-exports React's actual source files (mechanically Flow-stripped
 * by `formal/prepare-react.mjs`):
 *   - packages/react-reconciler/src/ReactFiberDevToolsHook.js (evaluated first for ESM cycle order)
 *   - packages/react-reconciler/src/ReactFiberLane.js
 *   - packages/react-reconciler/src/ReactFiberFlags.js
 *   - packages/react-reconciler/src/ReactWorkTags.js
 */

import { isDevToolsPresent } from "../.react-esm/packages/react-reconciler/src/ReactFiberDevToolsHook.js";
import {
  createLaneMap,
  NoLanes,
  NoTimestamp,
} from "../.react-esm/packages/react-reconciler/src/ReactFiberLane.js";
import type { LaneRootState } from "./types.ts";

// Retain evaluation of ReactFiberDevToolsHook before ReactFiberLane
void isDevToolsPresent;

export * from "../.react-esm/packages/react-reconciler/src/ReactFiberLane.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactFiberFlags.js";
export * from "../.react-esm/packages/react-reconciler/src/ReactWorkTags.js";

/**
 * Constructs a fresh FiberRoot lane state matching ReactFiberRoot.js fields.
 */
export function createLaneRootState(): LaneRootState {
  return {
    pendingLanes: NoLanes,
    suspendedLanes: NoLanes,
    pingedLanes: NoLanes,
    warmLanes: NoLanes,
    expiredLanes: NoLanes,
    entangledLanes: NoLanes,
    indicatorLanes: NoLanes,
    errorRecoveryDisabledLanes: NoLanes,
    shellSuspendCounter: 0,
    entanglements: createLaneMap(NoLanes),
    expirationTimes: createLaneMap(NoTimestamp),
    hiddenUpdates: createLaneMap(null),
    pooledCacheLanes: NoLanes,
    pooledCache: null,
  };
}
