/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {
  buildDiamondBranchHIR,
  computeDominatorTree,
  computePostDominatorTree,
  constantPropagation,
  DisjointSet,
  eliminateRedundantPhi,
  enterSSA,
  makeBlockId,
  mergeConsecutiveBlocks,
  type CompilerHIRFunction,
} from '../lib/compiler-harness.ts';
import {
  checkDominatorSoundness,
  checkSSASingleAssignment,
} from '../lib/compiler-invariants.ts';

let ds = new DisjointSet();
let dsMap: Map<number, number> = new Map();

let hir: CompilerHIRFunction = buildDiamondBranchHIR(false);
let distinctBranches: boolean = true;
let stage: number = 0;
let domValid: boolean = true;
let postDomEntryReachable: boolean = true;
let mergePhiCount: number = 0;

function recordDominators(): void {
  const dom = computeDominatorTree(hir);
  const postDom = computePostDominatorTree(hir, {
    includeThrowsAsExitNode: false,
  });
  const b0 = makeBlockId(0);
  const b3 = makeBlockId(3);
  domValid = checkDominatorSoundness(hir, dom) && dom.get(b3) === b0;
  postDomEntryReachable = postDom.get(b0) === b3;
}

export function union12(): void {
  ds.union([1, 2]);
  dsMap = ds.canonicalize();
}

export function union23(): void {
  ds.union([2, 3]);
  dsMap = ds.canonicalize();
}

export function union34(): void {
  ds.union([3, 4]);
  dsMap = ds.canonicalize();
}

export function initDistinctDiamond(): void {
  if (stage !== 0) {
    return;
  }
  hir = buildDiamondBranchHIR(false);
  distinctBranches = true;
  recordDominators();
  stage = 1;
}

export function initSameValueDiamond(): void {
  if (stage !== 0) {
    return;
  }
  hir = buildDiamondBranchHIR(true);
  distinctBranches = false;
  recordDominators();
  stage = 1;
}

export function runEnterSSA(): void {
  if (stage !== 1) {
    return;
  }
  mergeConsecutiveBlocks(hir);
  enterSSA(hir);
  mergePhiCount = hir.body.blocks.get(makeBlockId(3))!.phis.size;
  recordDominators();
  stage = 2;
}

export function runPhiAndConstProp(): void {
  if (stage !== 2) {
    return;
  }
  eliminateRedundantPhi(hir);
  constantPropagation(hir);
  eliminateRedundantPhi(hir);
  mergePhiCount = hir.body.blocks.get(makeBlockId(3))!.phis.size;
  recordDominators();
  stage = 3;
}

export function disjointSetEquivalenceSound(): boolean {
  for (const [, root] of dsMap) {
    if (dsMap.get(root) !== root) {
      return false;
    }
  }
  const r1 = dsMap.get(1);
  const r2 = dsMap.get(2);
  const r3 = dsMap.get(3);
  if (r1 !== undefined && r2 !== undefined && r3 !== undefined) {
    if (r1 === r2 && r2 === r3 && r1 !== r3) {
      return false;
    }
  }
  return true;
}

export function dominatorAndPostDominatorSound(): boolean {
  return domValid && postDomEntryReachable;
}

export function ssaSingleAssignmentSound(): boolean {
  if (stage < 2) {
    return true;
  }
  return checkSSASingleAssignment(hir);
}

export function diamondPhiPlacedForDistinctBranches(): boolean {
  if (stage < 2 || !distinctBranches) {
    return true;
  }
  return mergePhiCount >= 1;
}
