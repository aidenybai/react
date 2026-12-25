/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** A console that keeps what React logs, as tla-ts has none. Import it before React. */
export const logged: Array<ReadonlyArray<unknown>> = [];

const log = (...args: ReadonlyArray<unknown>) => {
  logged.push(args);
};
(globalThis as any).console = {log, info: log, warn: log, error: log};
