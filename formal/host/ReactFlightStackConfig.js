/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/**
 * In place of `ReactFlightStackConfigV8.js`, which has V8 give it the call sites of an
 * error: `Error.prepareStackTrace`, which tla-ts leaves out. Every error comes from
 * the same line here.
 */
const parse = () => [['render', 'app.js', 7, 9, 6, 1, false]];

export {parse as parseStackTrace, parse as parseStackTracePrivate};
