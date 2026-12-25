/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/** DevTools leaves out the extension, which a bundler finds. */
export {computeSourceURL, isAbsolute, normalize, relative} from 'source-map-js/lib/util.js';
