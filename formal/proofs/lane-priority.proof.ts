/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

let pendingSync: boolean = false;
let pendingTrans: boolean = false;
let pendingRetry: boolean = false;
let pendingIdle: boolean = false;

let suspendedTrans: boolean = false;
let pingedTrans: boolean = false;

let expiredSync: boolean = false;
let expiredTrans: boolean = false;
let expiredRetry: boolean = false;
let expiredIdle: boolean = false;

let activeLane: number = 0;

export function scheduleSync(): void {
  pendingSync = true;
  suspendedTrans = false;
  pingedTrans = false;
}

export function scheduleTransition(): void {
  pendingTrans = true;
  suspendedTrans = false;
  pingedTrans = false;
}

export function scheduleRetry(): void {
  pendingRetry = true;
  suspendedTrans = false;
  pingedTrans = false;
}

export function scheduleIdle(): void {
  pendingIdle = true;
}

export function pickNextLane(): void {
  if (pendingSync) {
    activeLane = 1;
  } else if (pendingTrans) {
    if (!suspendedTrans) {
      activeLane = 2;
    } else if (pingedTrans) {
      activeLane = 2;
    } else if (pendingRetry) {
      activeLane = 3;
    } else {
      activeLane = 0;
    }
  } else if (pendingRetry) {
    activeLane = 3;
  } else if (pendingIdle) {
    activeLane = 4;
  } else {
    activeLane = 0;
  }
}

export function suspendActiveTransition(): void {
  if (activeLane === 2 && pendingTrans) {
    suspendedTrans = true;
    pingedTrans = false;
    activeLane = 0;
  }
}

export function pingSuspendedTransition(): void {
  if (suspendedTrans) {
    pingedTrans = true;
  }
}

export function expireStarvedLanes(): void {
  if (pendingSync) {
    expiredSync = true;
  }
  if (pendingTrans) {
    if (!suspendedTrans) {
      expiredTrans = true;
    } else if (pingedTrans) {
      expiredTrans = true;
    }
  }
}

export function commitActiveLane(): void {
  if (activeLane === 1) {
    pendingSync = false;
    expiredSync = false;
    suspendedTrans = false;
    pingedTrans = false;
    activeLane = 0;
  } else if (activeLane === 2) {
    pendingTrans = false;
    expiredTrans = false;
    suspendedTrans = false;
    pingedTrans = false;
    activeLane = 0;
  } else if (activeLane === 3) {
    pendingRetry = false;
    suspendedTrans = false;
    pingedTrans = false;
    activeLane = 0;
  } else if (activeLane === 4) {
    pendingIdle = false;
    suspendedTrans = false;
    pingedTrans = false;
    activeLane = 0;
  }
}

export function suspendedSubsetPending(): boolean {
  if (suspendedTrans) {
    return pendingTrans;
  }
  return true;
}

export function pingedSubsetSuspended(): boolean {
  if (pingedTrans) {
    return suspendedTrans;
  }
  return true;
}

export function expiredSyncSubsetPending(): boolean {
  if (expiredSync) {
    return pendingSync;
  }
  return true;
}

export function expiredTransSubsetPending(): boolean {
  if (expiredTrans) {
    return pendingTrans;
  }
  return true;
}

export function idleAndRetryNeverExpire(): boolean {
  return !expiredIdle && !expiredRetry;
}

export function activeLaneRangeValid(): boolean {
  return activeLane >= 0 && activeLane <= 4;
}
