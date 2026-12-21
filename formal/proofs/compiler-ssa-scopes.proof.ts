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
let scopeDeps: number = 0;
let reactiveInputs: number = 0;
let hookCallsUnconditional: number = 0;
let conditionalHookError: boolean = false;

export function defineSsaValue(): void {
  nextSsaId = nextSsaId + 1;
  defCount = defCount + 1;
  scopeEnd = nextSsaId;
}

export function addReactiveDependency(): void {
  reactiveInputs = reactiveInputs + 1;
  scopeDeps = scopeDeps + 1;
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
    scopeDeps >= 0 &&
    reactiveInputs >= 0 &&
    hookCallsUnconditional >= 0
  );
}

export function ssaUniqueDefinitions(): boolean {
  return nextSsaId === defCount;
}

export function mutableRangeOrdered(): boolean {
  return scopeStart <= scopeEnd && scopeEnd === nextSsaId;
}

export function reactiveDependenciesComplete(): boolean {
  return scopeDeps === reactiveInputs;
}
