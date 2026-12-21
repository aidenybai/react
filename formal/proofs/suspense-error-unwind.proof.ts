/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

let activityHidden: boolean = false;
let activityEffectsActive: boolean = true;
let activityPreserved: number = 0;
let activityDeferred: number = 0;
let activityDispatched: number = 0;

let shouldCapture: boolean = false;
let didCapture: boolean = false;
let contextDepth: number = 0;
let unwinding: boolean = false;
let committedError: boolean = false;

export function hideActivity(): void {
  if (!activityHidden) {
    activityHidden = true;
    activityEffectsActive = false;
  }
}

export function showActivity(): void {
  if (activityHidden) {
    activityHidden = false;
    activityPreserved = activityPreserved + activityDeferred;
    activityDeferred = 0;
    activityEffectsActive = true;
  }
}

export function updateActivity(): void {
  activityDispatched = activityDispatched + 1;
  if (activityHidden) {
    activityDeferred = activityDeferred + 1;
  } else {
    activityPreserved = activityPreserved + 1;
  }
}

export function throwInChild(): void {
  if (!unwinding && !shouldCapture && !didCapture) {
    shouldCapture = true;
    unwinding = true;
    contextDepth = 2;
  }
}

export function unwindToBoundary(): void {
  if (unwinding) {
    contextDepth = 0;
    unwinding = false;
    if (shouldCapture) {
      shouldCapture = false;
      didCapture = true;
    }
  }
}

export function commitErrorFallback(): void {
  if (didCapture && !unwinding) {
    didCapture = false;
    committedError = true;
  }
}

export function abortThrownRender(): void {
  if (unwinding || shouldCapture || didCapture) {
    unwinding = false;
    shouldCapture = false;
    didCapture = false;
    contextDepth = 0;
  }
}

export function resetBoundary(): void {
  if (committedError && !unwinding && !shouldCapture && !didCapture) {
    committedError = false;
  }
}

export function activityConservation(): boolean {
  return (
    activityPreserved >= 0 &&
    activityDeferred >= 0 &&
    activityDispatched >= 0 &&
    activityPreserved + activityDeferred === activityDispatched
  );
}

export function activityVisibilityEffectCoherence(): boolean {
  if (activityHidden) {
    return !activityEffectsActive;
  }
  return activityEffectsActive && activityDeferred === 0;
}

export function captureFlagsExclusive(): boolean {
  return !(shouldCapture && didCapture);
}

export function contextStackBalancedWhenNotUnwinding(): boolean {
  if (!unwinding) {
    return contextDepth === 0;
  }
  return contextDepth >= 0;
}
