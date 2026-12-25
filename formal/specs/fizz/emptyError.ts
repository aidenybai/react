/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * Errors without a stack. tla-ts doesn't know the places in a real one, and stops when React reads it:
 * ../../repros/gaps/fizz-error-stack.tla.ts.
 */
function EmptyError(message: string = '', options?: {cause?: unknown}) {
  // React also calls it without `new`.
  return {name: 'Error', message, stack: '', ...options};
}

/** Call it after React has loaded. */
export const removeStacks = (): void => {
  (globalThis as any).Error = EmptyError;
};
