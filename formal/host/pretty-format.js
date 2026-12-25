/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** Only for the logs of the compiler. The package loads `node:module`. */
export default value => JSON.stringify(value) ?? String(value);
