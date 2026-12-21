/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

let inputA: number = 0;
let inputB: number = 0;
let slotInitialized: boolean = false;
let slotDepA: number = 0;
let slotVal: number = 0;
let outputVal: number = 0;
let recomputations: number = 0;
let distinctACount: number = 0;

export function changeA(): void {
  inputA = inputA + 1;
  if (!slotInitialized) {
    slotDepA = inputA;
    slotVal = inputA * 3 + 1;
    slotInitialized = true;
    recomputations = recomputations + 1;
    distinctACount = distinctACount + 1;
  } else if (slotDepA !== inputA) {
    slotDepA = inputA;
    slotVal = inputA * 3 + 1;
    recomputations = recomputations + 1;
    distinctACount = distinctACount + 1;
  }
  outputVal = slotVal + inputB;
}

export function changeBOnly(): void {
  inputB = inputB + 1;
  if (!slotInitialized) {
    slotDepA = inputA;
    slotVal = inputA * 3 + 1;
    slotInitialized = true;
    recomputations = recomputations + 1;
    distinctACount = distinctACount + 1;
  }
  outputVal = slotVal + inputB;
}

export function nonNegativeCounters(): boolean {
  return (
    inputA >= 0 &&
    inputB >= 0 &&
    slotDepA >= 0 &&
    recomputations >= 0 &&
    distinctACount >= 0
  );
}

export function memoCacheMatchesSemantics(): boolean {
  if (slotInitialized) {
    return (
      slotDepA === inputA &&
      slotVal === inputA * 3 + 1 &&
      outputVal === inputA * 3 + 1 + inputB
    );
  }
  return outputVal === 0 && inputA === 0 && inputB === 0;
}

export function recomputationsBoundedByDependencyChanges(): boolean {
  return recomputations === distinctACount;
}
