/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The APIs of the browser that the extension uses, for one tab. Nothing moves on its own: each
 * channel keeps its messages until `deliver` passes on the oldest. Import it before the extension.
 */
import './devtools-globals.ts';

type Listener = (...args: Array<any>) => unknown;

const createEvent = () => {
  const listeners: Array<Listener> = [];
  return {
    listeners,
    addListener: (listener: Listener) => {
      listeners.push(listener);
    },
    removeListener: (listener: Listener) => {
      const index = listeners.indexOf(listener);
      if (index >= 0) listeners.splice(index, 1);
    },
  };
};

/** Where a message goes: the service worker, the panel of DevTools, a content script, or the window of the page. */
export type Channel = 'worker' | 'panel' | 'tab' | 'window';

export const TAB = 7;
export const channels: Record<Channel, Array<any>> = {worker: [], panel: [], tab: [], window: []};
/** `chrome.runtime.onMessage` of every script, in the order in which they load. */
export const runtimeMessages = createEvent();
const windowListeners: Array<Listener> = [];

/** What the network panel and the page have. The spec sets it. */
export const browser = {
  resources: [] as Array<{
    url: string;
    getContent: (receive: (text: string | null) => void) => void;
  }>,
  entries: [] as Array<unknown>,
  /** `chrome.devtools.inspectedWindow.eval`. */
  evaluate: (_code: string, receive: (result: unknown, exception?: unknown) => void): void =>
    receive(null),
  /** The requests of the content script that have no answer yet. */
  fetches: [] as Array<{
    readonly url: string;
    readonly succeed: (response: unknown) => void;
    readonly fail: (error: unknown) => void;
  }>,
};

const ignore = () => {};
Object.assign(window, {
  addEventListener: (type: string, listener: Listener) => {
    if (type === 'message') windowListeners.push(listener);
  },
  removeEventListener: ignore,
  postMessage: (data: unknown) => {
    channels.window.push(data);
  },
});
const chrome = {
  runtime: {
    onMessage: runtimeMessages,
    onConnect: createEvent(),
    // Chrome hands messages of a content script to the panel too, which ignores them.
    sendMessage: (message: any) => {
      channels[message.source === 'react-devtools-background' ? 'panel' : 'worker'].push(message);
    },
    getURL: (path: string) => path,
  },
  tabs: {
    onCreated: createEvent(),
    onUpdated: createEvent(),
    onActivated: createEvent(),
    query: (_filter: unknown, receive: (tabs: Array<unknown>) => void) => receive([]),
    sendMessage: (_tab: number, message: unknown) =>
      new Promise((respond, fail) => {
        channels.tab.push({message, respond, fail});
      }),
  },
  scripting: {
    ExecutionWorld: {ISOLATED: 'ISOLATED', MAIN: 'MAIN'},
    unregisterContentScripts: () => Promise.resolve(),
    registerContentScripts: () => Promise.resolve(),
    executeScript: () => Promise.resolve(),
  },
  action: {setIcon: ignore, setPopup: ignore},
  devtools: {
    inspectedWindow: {
      tabId: TAB,
      getResources: (receive: (resources: Array<unknown>) => void) => receive(browser.resources),
      eval: (code: string, receive: (result: unknown, exception?: unknown) => void) =>
        browser.evaluate(code, receive),
    },
    network: {
      getHAR: (receive: (log: {entries: Array<unknown>}) => void) =>
        receive({entries: browser.entries}),
    },
  },
};
/** tla-ts leaves out `URL`. The addresses here need no encoding. */
class Address {
  readonly href: string;
  constructor(address: string) {
    this.href = address;
  }
  toString() {
    return this.href;
  }
}
Object.defineProperty(globalThis, 'URL', {configurable: true, writable: true, value: Address});
Object.assign(globalThis, {
  chrome,
  __IS_CHROME__: true,
  AbortSignal: {timeout: ignore},
  fetch: (url: string) => ({
    then: (succeed: (response: unknown) => void, fail: (error: unknown) => void) => {
      browser.fetches.push({url, succeed, fail});
    },
  }),
});

export const receiveInWindow = (data: unknown): void => {
  windowListeners.slice().forEach(listener => listener({source: window, data}));
};
