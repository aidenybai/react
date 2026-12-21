/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {
  assertConsistentIdentifiers,
  assertTerminalSuccessorsExist,
  assertValidBlockNesting,
  assertValidMutableRanges,
  type CompilerHIRFunction,
} from './compiler-harness.ts';

export function checkDominatorSoundness(
  hir: CompilerHIRFunction,
  dom: {entry: number; get: (id: number) => number | null},
): boolean {
  if (dom.entry !== hir.body.entry) {
    return false;
  }
  for (const [blockId] of hir.body.blocks) {
    let cur: number | null = blockId;
    let steps = 0;
    const limit = hir.body.blocks.size + 1;
    while (cur !== null && cur !== dom.entry) {
      const idom = dom.get(cur);
      if (idom === cur || steps > limit) {
        return false;
      }
      cur = idom;
      steps += 1;
    }
    if (blockId !== dom.entry && cur !== dom.entry) {
      return false;
    }
  }
  return true;
}

export function checkSSASingleAssignment(hir: CompilerHIRFunction): boolean {
  const defined = new Set<number>();
  for (const param of hir.params) {
    if (defined.has(param.identifier.id)) {
      return false;
    }
    defined.add(param.identifier.id);
  }
  for (const [, block] of hir.body.blocks) {
    for (const phi of block.phis) {
      if (defined.has(phi.place.identifier.id)) {
        return false;
      }
      defined.add(phi.place.identifier.id);
      if (phi.operands.size !== block.preds.size) {
        return false;
      }
      for (const [pred] of phi.operands) {
        if (!block.preds.has(pred)) {
          return false;
        }
      }
    }
    for (const instr of block.instructions) {
      if (defined.has(instr.lvalue.identifier.id)) {
        return false;
      }
      defined.add(instr.lvalue.identifier.id);
    }
  }
  try {
    assertConsistentIdentifiers(hir);
    assertTerminalSuccessorsExist(hir);
  } catch {
    return false;
  }
  return true;
}

export function checkCompilerScopeAndRangeSoundness(
  hir: CompilerHIRFunction,
  hasScopeTerminals: boolean,
): boolean {
  for (const [, block] of hir.body.blocks) {
    for (const instr of block.instructions) {
      const range = instr.lvalue.identifier.mutableRange;
      if (range.start > range.end) {
        return false;
      }
      const scope = instr.lvalue.identifier.scope;
      if (scope !== null && scope.range.start > scope.range.end) {
        return false;
      }
    }
  }
  try {
    assertValidMutableRanges(hir);
    if (hasScopeTerminals) {
      assertValidBlockNesting(hir);
    }
  } catch {
    return false;
  }
  return true;
}
