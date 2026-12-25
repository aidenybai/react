/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/** The index of `HIR` without `Environment`, `BuildHIR` and the printers. See `compiler-index.js`. */
export * from '../../compiler/packages/babel-plugin-react-compiler/src/HIR/HIR';
export {assertConsistentIdentifiers} from '../../compiler/packages/babel-plugin-react-compiler/src/HIR/AssertConsistentIdentifiers';
export {
  assertTerminalPredsExist,
  assertTerminalSuccessorsExist,
} from '../../compiler/packages/babel-plugin-react-compiler/src/HIR/AssertTerminalBlocksExist';
export {
  computeDominatorTree,
  computePostDominatorTree,
} from '../../compiler/packages/babel-plugin-react-compiler/src/HIR/Dominator';
export {
  markInstructionIds,
  markPredecessors,
  removeUnnecessaryTryCatch,
  reversePostorderBlocks,
} from '../../compiler/packages/babel-plugin-react-compiler/src/HIR/HIRBuilder';
export {mergeConsecutiveBlocks} from '../../compiler/packages/babel-plugin-react-compiler/src/HIR/MergeConsecutiveBlocks';
