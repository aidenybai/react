/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * A page whose server sends data for the external runtime in place of scripts. The runtime runs when it
 * is loaded, so import it after this module: it finds the shell in the document, which still loads.
 */
import '../../src/World.ts';
import * as ReactModule from '../../.source/fizz-experimental/packages/react/src/ReactClient.js';
import * as ServerModule from '../../.source/fizz-experimental/packages/react-server/src/ReactFizzServer.js';
import * as ConfigModule from '../../.source/fizz-experimental/packages/react-dom-bindings/src/server/ReactFizzConfigDOM.js';
import {Browser, type BrowserNode} from './Browser.ts';
import {createFizz, Deferred} from './createFizz.ts';
import {world} from '../../src/World.ts';

const {React, h, Await, Render} = createFizz(ReactModule, ServerModule, ConfigModule);

export type Name = 'x' | 'y';
export const names: ReadonlyArray<Name> = ['x', 'y'];
export const waits = {x: new Deferred(), y: new Deferred(), inner: new Deferred()};

const boundary = (name: Name, ...children: Array<any>) =>
  h(
    React.Suspense,
    {fallback: h('i', null, `no ${name}`)},
    h(Await, {on: waits[name]}, h('p', null, name, ...children)),
  );
export const render = Render.start(
  h(
    'html',
    null,
    h('head'),
    h(
      'body',
      null,
      boundary('x', h(Await, {on: waits.inner}, h('b', null, 'inner'))),
      boundary('y'),
    ),
  ),
  {externalRuntime: 'runtime.js'},
);

/** The observer of the runtime, and what it hasn't seen yet. */
let observer: ((records: Array<any>) => void) | undefined;
let added: Array<BrowserNode> = [];
const listeners: Record<string, () => void> = {};
const takeRecords = () => [{addedNodes: added.splice(0)}];

const start = (): Browser => {
  world.settle();
  render.flow();
  const live = new Browser(render.output, {
    live: true,
    onInsert: node => {
      if (node.parentNode?.tagName === 'BODY') added.push(node);
    },
  });
  added = [];
  const outer = globalThis as any;
  Object.assign(outer.document, {readyState: 'loading'});
  outer.document.body = live.document.elements.find(({tagName}) => tagName === 'BODY');
  outer.addEventListener = (name: string, listener: () => void) => {
    listeners[name] = listener;
  };
  outer.MutationObserver = class {
    private readonly callback: (records: Array<any>) => void;
    constructor(callback: (records: Array<any>) => void) {
      this.callback = callback;
    }
    observe(): void {
      observer = this.callback;
    }
    disconnect(): void {
      observer = undefined;
    }
    takeRecords = takeRecords;
  };
  return live;
};
export const browser = start();
let written = render.output.length;

/** The page gets what the server has written since. */
export const receive = (): void => {
  browser.write(render.output.slice(written));
  written = render.output.length;
};
export const hasRecords = (): boolean => added.length > 0;
/** Calls the observer, as the browser does after a piece of the document. */
export const observe = (): void => {
  if (added.length > 0) observer?.(takeRecords());
};
/** The end of the document. */
export const finish = (): void => {
  listeners.DOMContentLoaded?.();
};
