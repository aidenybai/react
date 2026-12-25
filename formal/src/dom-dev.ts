/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The `dom-dev` build of React DOM, and what it writes to the console. */
import {createRootErrorListener, warnings} from './dom-console.ts';
import {document, Dom, world} from './browser.ts';
import * as React from '../.source/dom-dev/packages/react/src/ReactClient.js';
import * as ReactDOMClient from '../.source/dom-dev/packages/react-dom/src/client/ReactDOMClient.js';
import * as ReactDOM from '../.source/dom-dev/packages/react-dom/src/shared/ReactDOM.js';

export {React, ReactDOM, world};
export const h = React.createElement as (type: any, props?: any, ...children: Array<any>) => any;
const {flushSync} = ReactDOM as {flushSync: (run: () => void) => void};

export interface DevRoot {
  readonly container: any;
  /** Renders to the end, and returns the warnings about it. */
  readonly render: (element: unknown) => ReadonlyArray<string>;
  readonly unmount: () => void;
}
const collect = (run: () => void): ReadonlyArray<string> => {
  warnings.length = 0;
  world.event(run);
  world.settle();
  return [...warnings];
};
const createContainer = (): any => document.body.appendChild(document.createElement('div'));
const wrap = (container: any, root: any): DevRoot => ({
  container,
  render: element => collect(() => flushSync(() => root.render(element))),
  unmount: () => {
    world.event(() => flushSync(() => root.unmount()));
    world.settle();
    container.parentNode?.removeChild(container);
  },
});
/** `container` can be a document of its own. */
export const createRoot = (container = createContainer()): DevRoot => {
  return wrap(container, (ReactDOMClient.createRoot as any)(container, createRootErrorListener()));
};

export const createDocument = (): any => {
  const page = new Dom.Document();
  const html = page.appendChild(page.createElement('html'));
  html.appendChild(page.createElement('head'));
  html.appendChild(page.createElement('body'));
  return page;
};

/** Hydrates what a server sent: the root and the warnings. */
export const hydrate = (
  html: string,
  element: unknown,
): {readonly root: DevRoot; readonly warnings: ReadonlyArray<string>} => {
  const container = createContainer();
  container.innerHTML = html;
  let root: any;
  const list = collect(() => {
    root = (ReactDOMClient.hydrateRoot as any)(container, element, createRootErrorListener());
  });
  return {root: wrap(container, root), warnings: list};
};
