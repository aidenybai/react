/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import traverse from '@babel/traverse';

/**
 * `transformFromAstSync` of `@babel/core` for plugins with a visitor of `Program`, which is what React
 * Compiler has. The package reads files when it loads.
 */
export const transformFromAstSync = (ast, code, {filename, plugins}) => {
  const visitors = plugins.map(([plugin, options]) => ({
    ...plugin({}).visitor.Program,
    pass: {
      filename,
      opts: options,
      file: {
        ast,
        code,
        opts: {plugins: plugins.map(([own, , name]) => ({key: name ?? own.name}))},
      },
    },
  }));
  (traverse.default ?? traverse)(ast, {
    Program(path) {
      for (const {enter, pass} of visitors) enter?.(path, pass);
      for (const {exit, pass} of visitors) exit?.(path, pass);
      path.stop();
    },
  });
  return {ast};
};
