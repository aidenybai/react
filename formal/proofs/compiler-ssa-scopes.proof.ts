/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

let nextSsaId: number = 0;
let defCount: number = 0;
let scopeStart: number = 0;
let scopeEnd: number = 0;
let trackedDeps: number = 0;
let usedDeps: number = 0;
let hookCallsUnconditional: number = 0;
let conditionalHookError: boolean = false;

export function emitSsaInstruction(): void {
  nextSsaId = nextSsaId + 1;
  defCount = defCount + 1;
  scopeEnd = nextSsaId;
}

export function readReactiveDependency(): void {
  usedDeps = usedDeps + 1;
  trackedDeps = trackedDeps + 1;
}

export function trackCandidateDependency(): void {
  trackedDeps = trackedDeps + 1;
}

export function pruneUnusedDependency(): void {
  if (trackedDeps > usedDeps) {
    trackedDeps = trackedDeps - 1;
  }
}

export function recordUnconditionalHook(): void {
  hookCallsUnconditional = hookCallsUnconditional + 1;
}

export function attemptConditionalHook(): void {
  conditionalHookError = true;
}

export function nonNegativeCompilerState(): boolean {
  return (
    nextSsaId >= 0 &&
    defCount >= 0 &&
    scopeStart >= 0 &&
    scopeEnd >= 0 &&
    trackedDeps >= 0 &&
    usedDeps >= 0 &&
    hookCallsUnconditional >= 0
  );
}

export function ssaUniqueDefinitions(): boolean {
  return nextSsaId === defCount;
}

export function mutableRangeOrdered(): boolean {
  return scopeStart <= scopeEnd && scopeEnd <= nextSsaId;
}

export function trackedDepsCoverUsedDeps(): boolean {
  return usedDeps <= trackedDeps;
}
