/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {parse as parseBabel} from '@babel/parser';

/** `parse` of `flow-parser` and `hermes-parser` with their option `babel`, for programs without types. */
export const parse = (text, {sourceFilename, sourceType}) =>
  parseBabel(text, {plugins: ['jsx'], sourceFilename, sourceType});
