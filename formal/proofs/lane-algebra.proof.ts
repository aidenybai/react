/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

const SYNC_LANE: number = 1;
const DEFAULT_LANE: number = 2;
const TRANSITION_LANE: number = 3;
const RETRY_LANE: number = 4;
const IDLE_LANE: number = 5;

const pending: Set<number> = new Set([]);
const suspended: Set<number> = new Set([]);
const pinged: Set<number> = new Set([]);
const expired: Set<number> = new Set([]);

export function markSyncUpdated(): void {
  pending.add(SYNC_LANE);
  suspended.delete(TRANSITION_LANE);
  pinged.delete(TRANSITION_LANE);
}

export function markDefaultUpdated(): void {
  pending.add(DEFAULT_LANE);
  suspended.delete(TRANSITION_LANE);
  pinged.delete(TRANSITION_LANE);
}

export function markTransitionUpdated(): void {
  pending.add(TRANSITION_LANE);
  suspended.delete(TRANSITION_LANE);
  pinged.delete(TRANSITION_LANE);
}

export function markRetryUpdated(): void {
  pending.add(RETRY_LANE);
  suspended.delete(TRANSITION_LANE);
  pinged.delete(TRANSITION_LANE);
}

export function markIdleUpdated(): void {
  pending.add(IDLE_LANE);
}

export function markTransitionSuspended(): void {
  if (pending.has(TRANSITION_LANE)) {
    suspended.add(TRANSITION_LANE);
    pinged.delete(TRANSITION_LANE);
  }
}

export function markTransitionPinged(): void {
  if (suspended.has(TRANSITION_LANE)) {
    pinged.add(TRANSITION_LANE);
  }
}

export function markSyncExpired(): void {
  if (pending.has(SYNC_LANE)) {
    expired.add(SYNC_LANE);
  }
}

export function markDefaultExpired(): void {
  if (pending.has(DEFAULT_LANE)) {
    expired.add(DEFAULT_LANE);
  }
}

export function markTransitionExpired(): void {
  if (pending.has(TRANSITION_LANE)) {
    expired.add(TRANSITION_LANE);
  }
}

export function finishSyncLane(): void {
  pending.delete(SYNC_LANE);
  expired.delete(SYNC_LANE);
  suspended.delete(TRANSITION_LANE);
  pinged.delete(TRANSITION_LANE);
}

export function finishDefaultLane(): void {
  pending.delete(DEFAULT_LANE);
  expired.delete(DEFAULT_LANE);
  suspended.delete(TRANSITION_LANE);
  pinged.delete(TRANSITION_LANE);
}

export function finishTransitionLane(): void {
  pending.delete(TRANSITION_LANE);
  expired.delete(TRANSITION_LANE);
  suspended.delete(TRANSITION_LANE);
  pinged.delete(TRANSITION_LANE);
}

export function finishIdleLane(): void {
  pending.delete(IDLE_LANE);
}

export function suspendedSubsetPending(): boolean {
  if (suspended.has(TRANSITION_LANE)) {
    return pending.has(TRANSITION_LANE);
  }
  return true;
}

export function pingedSubsetSuspended(): boolean {
  if (pinged.has(TRANSITION_LANE)) {
    return suspended.has(TRANSITION_LANE);
  }
  return true;
}

export function syncExpiredSubsetPending(): boolean {
  if (expired.has(SYNC_LANE)) {
    return pending.has(SYNC_LANE);
  }
  return true;
}

export function defaultExpiredSubsetPending(): boolean {
  if (expired.has(DEFAULT_LANE)) {
    return pending.has(DEFAULT_LANE);
  }
  return true;
}

export function transitionExpiredSubsetPending(): boolean {
  if (expired.has(TRANSITION_LANE)) {
    return pending.has(TRANSITION_LANE);
  }
  return true;
}

export function retryAndIdleNeverExpire(): boolean {
  return !expired.has(RETRY_LANE) && !expired.has(IDLE_LANE);
}

export function nonIdleAndIdlePartitionDisjoint(): boolean {
  return (
    SYNC_LANE !== IDLE_LANE &&
    DEFAULT_LANE !== IDLE_LANE &&
    TRANSITION_LANE !== IDLE_LANE &&
    RETRY_LANE !== IDLE_LANE
  );
}
