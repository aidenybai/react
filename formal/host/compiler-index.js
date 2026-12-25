/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/**
 * What the passes of React Compiler import from the package. The real index also loads the Babel
 * plugin, the parser of the source and the types of all globals, and takes tla-ts some minutes.
 */
export {
  CompilerDiagnostic,
  CompilerError,
  CompilerErrorDetail,
  CompilerSuggestionOperation,
  ErrorCategory,
} from '../../compiler/packages/babel-plugin-react-compiler/src/CompilerError';
export {
  Effect,
  ValueKind,
  ValueReason,
} from '../../compiler/packages/babel-plugin-react-compiler/src/HIR/HIR';
