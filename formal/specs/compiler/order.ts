/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
// The compiler sorts names, and tla-ts has an order for few words only: see
// repros/gaps/compiler-locale-compare.tla.ts. For letters of one case this order is the same.
String.prototype.localeCompare = function (this: string, other: string) {
  const own = String(this);
  return own < other ? -1 : own > other ? 1 : 0;
};
