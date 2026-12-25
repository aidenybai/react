/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** A console that keeps what React writes. Import it before React, which looks at it when it loads. */
export const warnings: Array<string> = [];

/** The text of `console.error(format, ...values)`, without the stack that React adds at the end. */
const write = (format: unknown, ...values: ReadonlyArray<unknown>): void => {
  let next = 0;
  warnings.push(String(format).replace(/%s/g, () => String(values[next++])));
};
const ignore = () => {};
Object.defineProperty(globalThis, 'console', {
  configurable: true,
  writable: true,
  value: {
    error: write,
    warn: write,
    log: ignore,
    info: ignore,
    group: ignore,
    groupCollapsed: ignore,
    groupEnd: ignore,
  },
});

/** An error is a line too. */
export const createRootErrorListener = () => {
  const listen = (error: any) => {
    warnings.push(`Error: ${error.message}`);
  };
  return {onUncaughtError: listen, onCaughtError: listen, onRecoverableError: listen};
};
