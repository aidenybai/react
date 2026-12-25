/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** In place of `clipboard-js`, which needs a document. Keeps what DevTools copied. */
export const copied = [];
export const copy = text => {
  copied.push(text);
  return Promise.resolve();
};
