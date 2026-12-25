/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The `dom` build of React DOM on the DOM of `host/Dom.js` and the event loop of `World.ts`. */
import {Dom, document, window, world} from './browser.ts';
import * as React from '../.source/dom/packages/react/src/ReactClient.js';
import * as ReactDOMClient from '../.source/dom/packages/react-dom/src/client/ReactDOMClient.js';
import * as ReactDOM from '../.source/dom/packages/react-dom/src/shared/ReactDOM.js';
import * as Scheduler from '../.source/dom/packages/scheduler/index.js';
import {claimNextTransitionUpdateLane} from '../.source/dom/packages/react-reconciler/src/ReactFiberLane.js';

world.requestPaint = Scheduler.unstable_requestPaint;

export {Dom, document, React, ReactDOM, ReactDOMClient, Scheduler, window, world};
export const {show, user} = Dom;
export const h = React.createElement as (type: any, props?: any, ...children: Array<any>) => any;
export const {flushSync} = ReactDOM as {flushSync: <A>(run: () => A) => A};

export interface Root {
  readonly container: any;
  readonly render: (element: unknown) => void;
  readonly unmount: () => void;
  /** What `onUncaughtError`, `onCaughtError` and `onRecoverableError` got. */
  readonly errors: Array<{readonly kind: string; readonly error: any}>;
}

const getOptions = (errors: Root['errors'], options: object) => {
  const report = (kind: string) => (error: any) => {
    errors.push({kind, error});
  };
  return {
    onUncaughtError: report('uncaught'),
    onCaughtError: report('caught'),
    onRecoverableError: report('recoverable'),
    ...options,
  };
};
const createContainer = (): any => document.body.appendChild(document.createElement('div'));

/** React has two copies of a root in turns: whether the first of the last root is the current one. */
let isFirstCopy = () => true;

export const createRoot = (container: any = createContainer()): Root => {
  const errors: Root['errors'] = [];
  const root = (ReactDOMClient.createRoot as any)(container, getOptions(errors, {}));
  const {current} = root._internalRoot;
  isFirstCopy = () => root._internalRoot.current === current;
  return {
    container,
    errors,
    render: element => root.render(element),
    unmount: () => root.unmount(),
  };
};

/** Hydrates `html`, which a server sent into a new container, or a container that has it. */
export const hydrateRoot = (
  html: string | null,
  element: unknown,
  container: any = createContainer(),
): Root => {
  if (html !== null) container.innerHTML = html;
  const errors: Root['errors'] = [];
  const root = (ReactDOMClient.hydrateRoot as any)(container, element, getOptions(errors, {}));
  return {
    container,
    errors,
    render: next => root.render(next),
    unmount: () => root.unmount(),
  };
};

/** An event of the page whose updates React renders before it ends, and the microtasks after it. */
export const act = <A>(run: () => A): A => world.event(() => flushSync(run));

/**
 * Makes runs of any length possible: called before each event, it leaves few states. The app renders
 * two or three times more, so both copies that React has of a fiber are of the same props and the
 * first one is current, and transitions of other apps take the lanes up to the last one. It changes
 * nothing while there is work to do. With several roots it is for the last one.
 */
export const forget = (render: () => void): void => {
  if (!world.idle) return;
  for (let time = 0; time < 2 || (time === 2 && !isFirstCopy()); time++) act(render);
  world.settle();
  while ((claimNextTransitionUpdateLane as () => number)() !== lastTransitionLane) {}
  // React keeps the target of the last event, also after it is gone. Here that is the document.
  world.event(() => document.dispatchEvent(new Dom.Event('selectionchange')));
};
const lastTransitionLane = 0b10000000000000000;

/**
 * A promise whose callbacks are microtasks of `world`, where a native one has jobs of its own. Like
 * the promises of frameworks it tells its state, so `use` reads a settled one at once.
 */
export class Deferred<A = void> {
  status: 'pending' | 'fulfilled' | 'rejected' = 'pending';
  value: A | undefined = undefined;
  reason: unknown = undefined;
  private callbacks: Array<() => void> = [];
  private settle(): void {
    for (const callback of this.callbacks) queueMicrotask(callback);
    this.callbacks = [];
  }
  resolve(value: A): void {
    if (this.status !== 'pending') return;
    this.status = 'fulfilled';
    this.value = value;
    this.settle();
  }
  reject(reason: unknown): void {
    if (this.status !== 'pending') return;
    this.status = 'rejected';
    this.reason = reason;
    this.settle();
  }
  then(onValue?: (value: A) => void, onError?: (reason: unknown) => void): void {
    const call = () => {
      if (this.status === 'fulfilled') onValue?.(this.value as A);
      else onError?.(this.reason);
    };
    if (this.status === 'pending') this.callbacks.push(call);
    else queueMicrotask(call);
  }
}

/**
 * Nodes by number. When a check fails, tla-ts writes the arrays, maps and objects of a model, and for
 * nodes that would be the whole page, again for each path to it. It writes no instance of a class.
 */
export class Nodes<A = any> {
  [index: number]: A;
}
