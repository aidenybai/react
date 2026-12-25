/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** What the bundles of DevTools define. Import it after `World.ts` and before any module of DevTools. */
import './World.ts';

/** What reached the console that DevTools patches, once `isRecording` is true. */
export const terminal = {
  isRecording: false,
  lines: [] as Array<{readonly method: string; readonly args: ReadonlyArray<unknown>}>,
};

const createMethod =
  (method: string) =>
  (...args: Array<unknown>) => {
    if (terminal.isRecording) terminal.lines.push({method, args});
  };

const storage = new Map<string, string>();

Object.assign(globalThis, {
  __IS_CHROME__: false,
  __IS_EDGE__: false,
  __IS_FIREFOX__: false,
  __IS_NATIVE__: false,
  __IS_INTERNAL_VERSION__: false,
});
for (const [name, value] of Object.entries({
  console: {
    log: createMethod('log'),
    info: createMethod('info'),
    warn: createMethod('warn'),
    error: createMethod('error'),
    trace: createMethod('trace'),
    group: createMethod('group'),
    groupCollapsed: createMethod('groupCollapsed'),
    groupEnd: createMethod('groupEnd'),
  },
  localStorage: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, text: string) => {
      storage.set(key, text);
    },
    removeItem: (key: string) => {
      storage.delete(key);
    },
  },
  window: {},
  sessionStorage: {getItem: () => null, setItem: () => {}, removeItem: () => {}},
}))
  Object.defineProperty(globalThis, name, {configurable: true, writable: true, value});

export {storage};
