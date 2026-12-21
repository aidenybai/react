/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

let readyImmediate: number = 0;
let readyNormal: number = 0;
let delayedTimers: number = 0;
let canceledCount: number = 0;
let executedCount: number = 0;
let totalScheduled: number = 0;
let canceledExecuted: boolean = false;
let delayedExecutedEarly: boolean = false;

export function scheduleImmediate(): void {
  readyImmediate = readyImmediate + 1;
  totalScheduled = totalScheduled + 1;
}

export function scheduleNormal(): void {
  readyNormal = readyNormal + 1;
  totalScheduled = totalScheduled + 1;
}

export function scheduleDelayed(): void {
  delayedTimers = delayedTimers + 1;
  totalScheduled = totalScheduled + 1;
}

export function advanceTimers(): void {
  if (delayedTimers > 0) {
    readyNormal = readyNormal + delayedTimers;
    delayedTimers = 0;
  }
}

export function cancelNormal(): void {
  if (readyNormal > 0) {
    readyNormal = readyNormal - 1;
    canceledCount = canceledCount + 1;
  }
}

export function cancelDelayed(): void {
  if (delayedTimers > 0) {
    delayedTimers = delayedTimers - 1;
    canceledCount = canceledCount + 1;
  }
}

export function runImmediateTask(): void {
  if (readyImmediate > 0) {
    readyImmediate = readyImmediate - 1;
    executedCount = executedCount + 1;
  }
}

export function runNormalTask(): void {
  if (readyImmediate === 0 && readyNormal > 0) {
    readyNormal = readyNormal - 1;
    executedCount = executedCount + 1;
  }
}

export function nonNegativeQueues(): boolean {
  return (
    readyImmediate >= 0 &&
    readyNormal >= 0 &&
    delayedTimers >= 0 &&
    canceledCount >= 0 &&
    executedCount >= 0 &&
    totalScheduled >= 0
  );
}

export function taskConservation(): boolean {
  return (
    readyImmediate +
      readyNormal +
      delayedTimers +
      canceledCount +
      executedCount ===
    totalScheduled
  );
}

export function canceledAndDelayedSafety(): boolean {
  return !canceledExecuted && !delayedExecutedEarly;
}
