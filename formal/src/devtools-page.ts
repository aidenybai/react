/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * For repros: a page with the published React, and the published
 * `react-devtools-inline` connected to it, in jsdom. The page and the user
 * interface of DevTools get a copy of React each, so the hook sees the page only.
 */
import {settle, trackTimers, until} from './devtools-repro.ts';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {JSDOM} = require('jsdom');

const dom = new JSDOM('<!doctype html><div id="page"></div><div id="devtools"></div>', {
  url: 'https://example.com/',
  pretendToBeVisual: true,
});

const define = (name: string, value: unknown) =>
  Object.defineProperty(globalThis, name, {value, configurable: true, writable: true});

for (const name of [
  'document',
  'Element',
  'HTMLElement',
  'HTMLIFrameElement',
  'HTMLInputElement',
  'Node',
  'Event',
  'KeyboardEvent',
  'MouseEvent',
  'getComputedStyle',
  'localStorage',
  'sessionStorage',
  'CustomEvent',
  'MutationObserver',
])
  define(name, (dom.window as any)[name]);
trackTimers(dom.window);
define('window', dom.window);
define('self', dom.window);
class Observer {
  observe() {}
  unobserve() {}
  disconnect() {}
}
for (const target of [globalThis, dom.window]) {
  (target as any).ResizeObserver = Observer;
  (target as any).IntersectionObserver = Observer;
  (target as any).Worker = class {
    postMessage() {}
    addEventListener() {}
  };
  (target as any).requestIdleCallback ??= (run: () => void) => setTimeout(run, 0);
}
// jsdom has no layout: every element is 800 by 600.
const {prototype} = (dom.window as any).HTMLElement;
prototype.scrollBy = () => {};
prototype.scrollTo = () => {};
Object.defineProperties(prototype, {
  offsetWidth: {get: () => 800},
  offsetHeight: {get: () => 600},
  clientWidth: {get: () => 800},
  clientHeight: {get: () => 600},
});

const forgetReact = () => {
  for (const path of Object.keys(require.cache))
    if (/node_modules\/(react|react-dom|scheduler)\//.test(path)) delete require.cache[path];
};

export interface Page {
  readonly React: any;
  readonly ReactDOM: any;
  readonly ReactDOMClient: any;
  readonly container: any;
  readonly window: any;
}

export interface DevTools extends Page {
  readonly store: any;
  readonly bridge: any;
  /** Renders the user interface of DevTools, and returns its container. */
  readonly open: (props?: object) => Promise<any>;
  /** Connects DevTools to the page. `start` does it unless told not to. */
  readonly activate: () => Promise<void>;
  /** The Components tree as text, with two spaces for each level. */
  readonly print: () => string;
  readonly find: (name: string, nth?: number) => any;
  /** Waits until the Components tab has `text`, which `print` returns. */
  readonly waitForTree: (text: string) => Promise<void>;
}

const inline = 'react-devtools-inline';

/**
 * Loads the page with DevTools. `filters` are the saved component filters:
 * without them, host components are shown too.
 */
export const start = async ({
  filters = [],
  connect = true,
}: {filters?: ReadonlyArray<unknown>; connect?: boolean} = {}): Promise<DevTools> => {
  dom.window.localStorage.setItem('React::DevTools::componentFilters', JSON.stringify(filters));
  const uiReact = require('react');
  const uiReactDOM = require('react-dom/client');
  // The user interface is made for an experimental build of React, which also has
  // a cache of its own. It keeps inspected elements only: here, until the end.
  const caches = new Map<() => unknown, unknown>();
  uiReact.unstable_useCacheRefresh ??= () => () => caches.clear();
  uiReact.unstable_getCacheForType ??= (create: () => unknown) => {
    if (!caches.has(create)) caches.set(create, create());
    return caches.get(create);
  };
  const frontend = require(`${inline}/frontend`);
  forgetReact();
  const backend = require(`${inline}/backend`);
  backend.initialize(dom.window);
  (globalThis as any).__REACT_DEVTOOLS_GLOBAL_HOOK__ = (
    dom.window as any
  ).__REACT_DEVTOOLS_GLOBAL_HOOK__;
  const React = require('react');
  const ReactDOM = require('react-dom');
  const ReactDOMClient = require('react-dom/client');

  const toBackend: Array<(message: unknown) => void> = [];
  const toFrontend: Array<(message: unknown) => void> = [];
  const createWall = (
    receivers: Array<(message: unknown) => void>,
    targets: Array<(message: unknown) => void>,
  ) => ({
    listen: (receive: (message: unknown) => void) => {
      receivers.push(receive);
      return () => {
        receivers.splice(receivers.indexOf(receive), 1);
      };
    },
    // Messages arrive in their own task and are cloned, as `postMessage` does.
    send: (event: string, payload: unknown) => {
      const data = structuredClone({event, payload});
      setTimeout(() => targets.slice().forEach(receive => receive(data)), 0);
    },
  });
  const bridge = frontend.createBridge(dom.window, createWall(toFrontend, toBackend));
  const store = frontend.createStore(bridge);
  const Component = frontend.initialize(dom.window, {bridge, store});
  const backendBridge = backend.createBridge(dom.window, createWall(toBackend, toFrontend));
  const activate = async () => {
    backend.activate(dom.window, {bridge: backendBridge});
    await settle();
  };
  if (connect) await activate();

  const getAll = (): Array<any> => {
    const all: Array<any> = [];
    for (let index = 0; index < store.numElements; index++)
      all.push(store.getElementAtIndex(index));
    return all;
  };
  const print = () =>
    getAll()
      .map(element => `${'  '.repeat(element.depth)}${element.displayName}`)
      .join('\n');
  return {
    React,
    ReactDOM,
    ReactDOMClient,
    container: dom.window.document.getElementById('page'),
    window: dom.window,
    store,
    bridge,
    activate,
    open: async props => {
      const container = dom.window.document.getElementById('devtools')!;
      uiReactDOM
        .createRoot(container)
        .render(
          uiReact.createElement(Component, {browserTheme: 'light', showTabBar: true, ...props}),
        );
      await until('DevTools opens', () =>
        container.querySelector('[data-testname="ComponentSearchInput-Input"]'),
      );
      await settle();
      return container;
    },
    print,
    find: (name, nth = 0) => getAll().filter(element => element.displayName === name)[nth],
    waitForTree: async text => {
      await until(`DevTools shows ${JSON.stringify(text)}`, () => print() === text);
      await settle();
    },
  };
};

/** Types `text` into the search field of the Components tab, which selects the first result. */
export const search = async (ui: any, text: string): Promise<void> => {
  const input = ui.querySelector('[data-testname="ComponentSearchInput-Input"]');
  Object.getOwnPropertyDescriptor(
    (dom.window as any).HTMLInputElement.prototype,
    'value',
  )!.set!.call(input, text);
  input.dispatchEvent(new (dom.window as any).Event('input', {bubbles: true}));
  await settle();
};

const press = async (target: any, type: string, key: string, options: object) => {
  const init = {
    key,
    bubbles: true,
    cancelable: true,
    charCode: key === 'Enter' ? 13 : 0,
    ...options,
  };
  target.dispatchEvent(new (dom.window as any).KeyboardEvent(type, init));
  await settle();
};

/** Presses Enter in the search field, which selects the next result. */
export const goToNextResult = (ui: any): Promise<void> =>
  press(ui.querySelector('[data-testname="ComponentSearchInput-Input"]'), 'keypress', 'Enter', {});

/** Presses a key in the tree of components. */
export const pressInTree = (ui: any, key: string, options: object = {}): Promise<void> =>
  press(ui.querySelector('[class^="Tree___"] [class^="List___"]'), 'keydown', key, options);

/** The text of the selected row of the tree of components. */
export const getSelected = (ui: any): string | null =>
  ui.querySelector('[class*="SelectedElement___"]')?.textContent.replaceAll('\u00a0', ' ') ?? null;

/** Waits until the row with this text is selected. */
export const waitForSelected = async (ui: any, text: string): Promise<void> => {
  await until(`${text} is selected`, () => getSelected(ui) === text);
  await settle();
};

/** What the right-hand side of the Components tab shows for an element. */
export const inspect = async (
  {bridge, store}: DevTools,
  id: number,
  path: unknown = null,
): Promise<any> => {
  const requestID = Math.random();
  const response = new Promise<any>(resolve => {
    const listener = (data: any) => {
      if (data.responseID !== requestID) return;
      bridge.removeListener('inspectedElement', listener);
      resolve(data);
    };
    bridge.addListener('inspectedElement', listener);
  });
  const rendererID = store.getRendererIDForElement(id);
  bridge.send('inspectElement', {forceFullData: true, id, path, rendererID, requestID});
  return response;
};
