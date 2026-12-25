/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/**
 * What a build for development asks of its host besides the web APIs: a console and a
 * clock. The console keeps its calls, and time stands still. Import it before React.
 */
/** Each call: the method, then the arguments. */
export const calls = [];

const methods = ['assert', 'debug', 'dir', 'error', 'info', 'log', 'table', 'timeStamp', 'warn'];
const console = {};
for (const method of methods)
  console[method] = (...args) => {
    calls.push([method, ...args]);
  };

Object.assign(globalThis, {
  console,
  performance: {
    now: () => 1,
    timeOrigin: 1000,
    getEntriesByType: () => [],
    clearMeasures() {},
    measure: (name, options) => {
      calls.push(['measure', name, options]);
    },
  },
});
