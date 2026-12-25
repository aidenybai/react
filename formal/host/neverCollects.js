/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * A host with a `FinalizationRegistry` that never collects anything, which the language
 * allows. In development, React only keeps a debug channel open if there is one.
 */
globalThis.FinalizationRegistry = class FinalizationRegistry {
  register() {}
  unregister() {
    return false;
  }
};
