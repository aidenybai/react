/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {isDevToolsPresent} from '../.react-esm/packages/react-reconciler/src/ReactFiberDevToolsHook.js';
import {
  createLaneMap,
  NoLanes,
  NoTimestamp,
} from '../.react-esm/packages/react-reconciler/src/ReactFiberLane.js';
import type {LaneRootState} from './types.ts';

// Retain evaluation order so ReactFiberDevToolsHook initializes before ReactFiberLane.
void isDevToolsPresent;

export * from '../.react-esm/packages/react-reconciler/src/ReactFiberLane.js';
export * from '../.react-esm/packages/react-reconciler/src/ReactFiberFlags.js';
export * from '../.react-esm/packages/react-reconciler/src/ReactWorkTags.js';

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
