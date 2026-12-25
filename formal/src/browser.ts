/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The globals of a browser, on the DOM of `host/Dom.js` and the event loop of `World.ts`. */
import {world} from './World.ts';
import * as Dom from '../host/Dom.js';

const {window, document} = Dom;
const report = (error: unknown) => {
  world.errors.push(error);
};
Object.assign(Dom.hooks, {report});
Object.assign(window, {
  reportError: report,
  HTMLIFrameElement: Dom.HTMLIFrameElement,
  // React looks for these two when it loads, to tell which events the browser has.
  CompositionEvent: Dom.CompositionEvent,
  TextEvent: Dom.UIEvent,
});
const globals: Record<string, unknown> = {
  window,
  document,
  HTMLElement: Dom.Element,
  HTMLIFrameElement: Dom.HTMLIFrameElement,
  Node: Dom.Node,
  Event: Dom.Event,
  PointerEvent: Dom.PointerEvent,
  InputEvent: Dom.InputEvent,
  FormData: Dom.FormData,
  // A browser without the Network Information API, such as Safari.
  navigator: {connection: undefined, userAgent: ''},
};
for (const name of Object.keys(globals)) {
  Object.defineProperty(globalThis, name, {
    configurable: true,
    writable: true,
    value: globals[name],
  });
}
// React adds a random suffix to the names of its properties on nodes.
Math.random = () => 0.5;

export {Dom, document, window, world};
