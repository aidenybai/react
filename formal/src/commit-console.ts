/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * A console that a spec can write to: `console.error = …`. Import it before any module of React.
 * The console of the host takes strings only, and nobody can replace its methods in a model.
 */
const ignore = () => {};
Object.defineProperty(globalThis, 'console', {
  configurable: true,
  writable: true,
  value: {
    log: ignore,
    info: ignore,
    warn: ignore,
    error: ignore,
    group: ignore,
    groupCollapsed: ignore,
    groupEnd: ignore,
  },
});

export {};
