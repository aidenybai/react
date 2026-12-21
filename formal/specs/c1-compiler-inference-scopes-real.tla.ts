/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {
  analyseFunctions,
  buildMutatingComponentHIR,
  buildReactiveFunction,
  buildReactiveScopeTerminalsHIR,
  deadCodeElimination,
  eliminateRedundantPhi,
  enterSSA,
  inferMutationAliasingEffects,
  inferMutationAliasingRanges,
  inferReactivePlaces,
  inferReactiveScopeVariables,
  inferTypes,
  mergeOverlappingReactiveScopesHIR,
  mergeReactiveScopesThatInvalidateTogether,
  propagateScopeDependenciesHIR,
  pruneUnusedScopes,
  type CompilerHIRFunction,
} from '../lib/compiler-harness.ts';
import {
  checkCompilerScopeAndRangeSoundness,
  checkSSASingleAssignment,
} from '../lib/compiler-invariants.ts';

let hir: CompilerHIRFunction = buildMutatingComponentHIR(false);
let stage: number = 0;
let scopeCount: number = 0;
let scopeDepCount: number = 0;
let scopeDeclCount: number = 0;

export function selectSingleObjectComponent(): void {
  if (stage !== 0) {
    return;
  }
  hir = buildMutatingComponentHIR(false);
  stage = 1;
}

export function selectAliasingChainComponent(): void {
  if (stage !== 0) {
    return;
  }
  hir = buildMutatingComponentHIR(true);
  stage = 1;
}

export function runSSAAndTypeInference(): void {
  if (stage !== 1) {
    return;
  }
  enterSSA(hir);
  eliminateRedundantPhi(hir);
  inferTypes(hir);
  analyseFunctions(hir);
  stage = 2;
}

export function runAliasingAndMutationRanges(): void {
  if (stage !== 2) {
    return;
  }
  inferMutationAliasingEffects(hir);
  deadCodeElimination(hir);
  inferMutationAliasingRanges(hir, {isFunctionExpression: false});
  inferReactivePlaces(hir);
  stage = 3;
}

export function runReactiveScopesAndBuildRF(): void {
  if (stage !== 3) {
    return;
  }
  inferReactiveScopeVariables(hir);
  mergeOverlappingReactiveScopesHIR(hir);
  buildReactiveScopeTerminalsHIR(hir);
  propagateScopeDependenciesHIR(hir);
  const rf = buildReactiveFunction(hir) as {
    body: Array<{
      kind: string;
      scope?: {dependencies: Set<unknown>; declarations: Map<number, unknown>};
    }>;
  };
  mergeReactiveScopesThatInvalidateTogether(rf);
  pruneUnusedScopes(rf);

  let scopes = 0;
  let deps = 0;
  let decls = 0;
  for (let i = 0; i < rf.body.length; i++) {
    const item = rf.body[i];
    if (item.kind === 'scope' && item.scope !== undefined) {
      scopes += 1;
      deps += item.scope.dependencies.size;
      decls += item.scope.declarations.size;
    }
  }
  scopeCount = scopes;
  scopeDepCount = deps;
  scopeDeclCount = decls;
  stage = 4;
}

export function ssaPreservedBeforeScopeTerminals(): boolean {
  if (stage < 2 || stage >= 4) {
    return true;
  }
  return checkSSASingleAssignment(hir);
}

export function mutableRangesAndScopesSound(): boolean {
  if (stage < 3) {
    return true;
  }
  return checkCompilerScopeAndRangeSoundness(hir, stage >= 4);
}

export function reactiveScopeCapturesPropsDependency(): boolean {
  if (stage < 4) {
    return true;
  }
  return scopeCount >= 1 && scopeDepCount >= 1 && scopeDeclCount >= 1;
}
