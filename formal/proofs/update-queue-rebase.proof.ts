/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

let baseState: number = 0;
let memoizedState: number = 0;
let skippedLow: number = 0;
let rebasedHigh: number = 0;
let pendingSync: number = 0;
let pendingLow: number = 0;
let totalDispatched: number = 0;

export function enqueueSyncUpdate(): void {
  pendingSync = pendingSync + 1;
  totalDispatched = totalDispatched + 1;
}

export function enqueueTransitionUpdate(): void {
  pendingLow = pendingLow + 1;
  totalDispatched = totalDispatched + 1;
}

export function renderSyncOnly(): void {
  if (pendingSync > 0) {
    if (skippedLow === 0 && pendingLow === 0) {
      baseState = baseState + pendingSync;
      memoizedState = baseState;
      rebasedHigh = 0;
      pendingSync = 0;
    } else {
      skippedLow = skippedLow + pendingLow;
      pendingLow = 0;
      rebasedHigh = rebasedHigh + pendingSync;
      memoizedState = baseState + rebasedHigh;
      pendingSync = 0;
    }
  }
}

export function renderAllLanes(): void {
  if (skippedLow > 0 || pendingLow > 0 || pendingSync > 0) {
    baseState = baseState + skippedLow + rebasedHigh + pendingLow + pendingSync;
    memoizedState = baseState;
    skippedLow = 0;
    rebasedHigh = 0;
    pendingLow = 0;
    pendingSync = 0;
  }
}

export function nonNegativeCounts(): boolean {
  return (
    baseState >= 0 &&
    memoizedState >= 0 &&
    skippedLow >= 0 &&
    rebasedHigh >= 0 &&
    pendingSync >= 0 &&
    pendingLow >= 0 &&
    totalDispatched >= 0
  );
}

export function updateConservation(): boolean {
  return (
    baseState + skippedLow + rebasedHigh + pendingSync + pendingLow ===
    totalDispatched
  );
}

export function memoizedMatchesBasePlusRebased(): boolean {
  return memoizedState === baseState + rebasedHigh;
}

export function rebasedOnlyWhenSkippedExists(): boolean {
  if (skippedLow === 0) {
    return rebasedHigh === 0;
  }
  return true;
}

export function drainedQueueEqualsOracle(): boolean {
  if (pendingSync === 0 && pendingLow === 0 && skippedLow === 0) {
    return (
      memoizedState === totalDispatched &&
      baseState === totalDispatched &&
      rebasedHigh === 0
    );
  }
  return true;
}
