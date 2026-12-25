/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The default export of the package, as bundlers read it from CommonJS. Node gives the whole module. */
import * as traverse from '@babel/traverse/lib/index.js';

export default traverse.default.default ?? traverse.default;
