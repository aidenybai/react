/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * Stands in for the package of this name, because tla-ts can't read `Error.stack`: every stack
 * has the same frame, and `react-debug-tools` lists the Hooks of a component without the custom Hooks around them.
 * `src/devtools-inspect-hooks.ts`, which runs in Node, sets `parseErrorStack` to the real parser.
 */
export default {
  parse: error => globalThis.parseErrorStack?.(error) ?? [{source: 'at unknown'}],
};
