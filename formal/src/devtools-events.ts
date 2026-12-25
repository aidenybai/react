/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/** The settings of DevTools tell their readers about a change with an event of the window. */
import './devtools-globals.ts';

const listeners = new Map<string, Set<(event: any) => void>>();

export class SettingsEvent {
  readonly type: string;
  constructor(type: string) {
    this.type = type;
  }
}

/** Calls the listeners of the window. */
export const dispatch = (event: {readonly type: string}) => {
  listeners.get(event.type)?.forEach(listener => listener(event));
};

export const installEvents = () => {
  Object.assign(globalThis, {Event: SettingsEvent});
  Object.assign(window, {
    addEventListener: (type: string, listener: () => void) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(listener);
    },
    removeEventListener: (type: string, listener: () => void) => {
      listeners.get(type)?.delete(listener);
    },
    dispatchEvent: dispatch,
  });
};
