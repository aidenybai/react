/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * With Fast Refresh, an edit that makes a component throw unmounts the root, and
 * the edit that fixes it mounts the root again (ReactFresh-test.js: "remounts a
 * failed root on update"). A root of `hydrateRoot` stays empty: the runtime
 * retries with the element that the renderer reported through
 * `onScheduleFiberRoot`, and `createHydrationContainer` does not report the
 * initial children. Any later `root.render` makes it work.
 */
import {check, finish, settle} from '../../src/devtools-repro.ts';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {JSDOM} = require('jsdom');
const {window} = new JSDOM('<!doctype html>');
Object.assign(globalThis, {window, document: window.document});
const Refresh = require('react-refresh/runtime');
Refresh.injectIntoGlobalHook(globalThis);
const React = require('react');
const {createRoot, hydrateRoot} = require('react-dom/client');

const options = {onUncaughtError: () => {}};

/** What a bundler does for each version of a module. */
const define = (id: string, component: () => unknown) => {
  Refresh.register(component, id);
  return component;
};

const run = async (id: string, start: (container: any, element: unknown) => void) => {
  const container = window.document.createElement('div');
  container.innerHTML = 'first version';
  start(container, React.createElement(define(id, () => 'first version')));
  await settle();
  define(id, () => {
    throw new Error('a typo');
  });
  Refresh.performReactRefresh();
  await settle();
  check(container.textContent === '', 'the error does not unmount the root');
  define(id, () => 'fixed version');
  Refresh.performReactRefresh();
  await settle();
  return container.textContent;
};

const created = await run('Created', (container, element) =>
  createRoot(container, options).render(element),
);
const hydrated = await run('Hydrated', (container, element) =>
  hydrateRoot(container, element, options),
);
console.log(`after an edit with an error and one that fixes it:`);
console.log(`  createRoot:  ${created || 'empty'}`);
console.log(`  hydrateRoot: ${hydrated || 'empty'}`);
check(created === 'fixed version', 'a root of createRoot does not come back');
finish(hydrated, 'fixed version', '', 'the hydrated root does not come back');
