/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/** In place of the worker: the build turns the module into a function that starts one. */
import * as module from '../../packages/react-devtools-shared/src/hooks/parseHookNames/parseSourceAndMetadata.js';

export default () => ({
  parseSourceAndMetadata: async (...args) => module.parseSourceAndMetadata(...args),
  purgeCachedMetadata: () => module.purgeCachedMetadata(),
});
