/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** Only for `runBabelPluginReactCompiler`. The package reads files when it loads. */
export const transformFromAstSync = () => {
  throw new Error('host/babel-core.js has no transformFromAstSync');
};
