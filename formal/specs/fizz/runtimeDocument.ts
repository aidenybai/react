/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * A document for the external runtime with a stylesheet, a form and boundaries that fail, and what the
 * runtime asks of a browser. It runs when it is loaded, so call `write` in a module that comes before it.
 */
import '../../src/World.ts';
import * as ReactModule from '../../.source/fizz-experimental/packages/react/src/ReactClient.js';
import * as ServerModule from '../../.source/fizz-experimental/packages/react-server/src/ReactFizzServer.js';
import * as ConfigModule from '../../.source/fizz-experimental/packages/react-dom-bindings/src/server/ReactFizzConfigDOM.js';
import {world} from '../../src/World.ts';
import {Browser, show, type BrowserNode} from './Browser.ts';
import {createFizz, Deferred} from './createFizz.ts';

const {React, h, Await, Render} = createFizz(ReactModule, ServerModule, ConfigModule);

export type Name = 'styled' | 'plain';
export const names: ReadonlyArray<Name> = ['styled', 'plain'];
const waits = {styled: new Deferred(), plain: new Deferred()};
const results: Partial<Record<Name, 'ready' | 'failed'>> = {};
const boundary = (name: Name, ...children: Array<any>) =>
  h(
    React.Suspense,
    {fallback: h('i', null, `no ${name}`)},
    h(Await, {on: waits[name]}, h('p', null, name), ...children),
  );
export const render = Render.start(
  h(
    'html',
    null,
    h('head'),
    h(
      'body',
      null,
      h('form', {action: () => {}}),
      boundary('styled', h('link', {rel: 'stylesheet', href: 'sheet', precedence: 'low'})),
      boundary('plain'),
    ),
  ),
  {externalRuntime: 'runtime.js'},
);
world.settle();
render.flow();

/** An observer of the children of one node. */
interface Observer {
  readonly target: BrowserNode;
  readonly callback: (records: Array<any>) => void;
  added: Array<BrowserNode>;
}
let observers: Array<Observer> = [];
const listeners: Record<string, (event?: any) => void> = {};

export const browser = new Browser('', {
  live: true,
  onInsert: node => {
    for (const {target, added} of observers) if (target === node.parentNode) added.push(node);
  },
});
const outer = globalThis as any;
const {document} = outer;
const find = (tag: string) => browser.document.elements.find(({tagName}) => tagName === tag);
document.readyState = 'loading';
Object.defineProperty(document, 'body', {get: () => find('BODY') ?? null});
Object.defineProperty(document, 'documentElement', {get: () => find('HTML')});
outer.addEventListener = (name: string, listener: () => void) => {
  listeners[name] = listener;
};
outer.FormData = class {};
outer.MutationObserver = class {
  private readonly callback: (records: Array<any>) => void;
  constructor(callback: (records: Array<any>) => void) {
    this.callback = callback;
  }
  observe(target: BrowserNode): void {
    observers.push({target, callback: this.callback, added: []});
  }
  disconnect(): void {
    observers = observers.filter(({callback}) => callback !== this.callback);
  }
  takeRecords(): Array<any> {
    const observer = observers.find(({callback}) => callback === this.callback);
    return observer === undefined ? [] : [{addedNodes: observer.added.splice(0)}];
  }
};

let written = 0;
/** The page gets what the server has written, up to a place in it. */
export const write = (end: number = render.output.length): void => {
  if (end <= written) return;
  browser.write(render.output.slice(written, end));
  written = end;
};
/** Where the `<body>` starts, and where its content does. */
export const bodyAt = render.output.indexOf('<body>');
export const isInHead = (): boolean => written === bodyAt;

export const settle = (name: Name, result: 'ready' | 'failed'): void => {
  if (results[name] !== undefined) return;
  results[name] = result;
  if (result === 'ready') waits[name].resolve();
  else waits[name].reject(new Error(name));
  world.settle();
};

export const hasRecords = (): boolean => observers.some(({added}) => added.length > 0);
/** Calls the observers, as the browser does after a piece of the document. */
export const observe = (): void => {
  for (const {callback, added} of observers) {
    if (added.length > 0) callback([{addedNodes: added.splice(0)}]);
  }
};
/** The end of the document. */
export const finish = (): void => {
  document.readyState = 'interactive';
  listeners.DOMContentLoaded?.();
};

let sheet: 'none' | 'loaded' | 'failed' = 'none';
const link = () =>
  browser.document.elements.find(({attributes}) => attributes.rel === 'stylesheet');
export const settleSheet = (result: 'loaded' | 'failed'): void => {
  const element = link();
  if (element === undefined || sheet !== 'none') return;
  sheet = result;
  if (result === 'loaded') element.onload?.();
  else element.onerror?.();
};

let submits = 0;
/** Someone sends the form before React hydrates it. */
export const submit = (): void => {
  if (submits > 0 || find('FORM') === undefined) return;
  const form = find('FORM')!;
  const target = {action: form.attributes.action, ownerDocument: document};
  const event = {
    target,
    submitter: null,
    defaultPrevented: false,
    preventDefault() {
      event.defaultPrevented = true;
    },
  };
  listeners.submit(event);
  submits += event.defaultPrevented ? 1 : 2;
};
/** The page keeps the form for React, and doesn't leave. */
export const keepsTheForm = (): boolean =>
  submits === (document.$$reactFormReplay?.length ?? 0) / 3 && submits < 2;

const text = (): string => show(browser.document).replace(/<div hidden[^]*?<\/div>/g, '');
const isShown = (name: Name): boolean => text().includes(`<p>${name}</p>`);
/** A boundary shows its content, with its stylesheet, or its fallback. */
export const showsWhatIsReady = (): boolean =>
  names.every(
    name =>
      !isShown(name) ||
      (!text().includes(`<i>no ${name}</i>`) &&
        results[name] === 'ready' &&
        (name === 'plain' || sheet === 'loaded')),
  );
/** Nothing that the server sent is left, once the browser has done all that waits. */
export const endsRight = (): boolean => {
  if (browser.isWaiting || hasRecords() || (link() !== undefined && sheet === 'none')) return true;
  const isLeft = browser.document.elements.some(node => node.dataset.bid !== undefined);
  return (
    !isLeft &&
    isShown('plain') === (results.plain === 'ready') &&
    isShown('styled') === (results.styled === 'ready' && sheet === 'loaded')
  );
};
/** The document has no scripts but the runtime itself. */
export const sendsNoScripts = (): boolean =>
  !/<script(?! src="runtime.js")/.test(render.output) &&
  browser.problems.length + render.problems.length === 0;
