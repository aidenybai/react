/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The experimental build of React DOM on jsdom, for repros of gestures. Only that build has them.
 * `package.json` has it next to the canary build, under other names.
 */
import {registerHooks} from 'node:module';
import {JSDOM} from 'jsdom';

// This React DOM asks for `react`, which would be the canary build.
registerHooks({
  resolve: (specifier, context, next) => {
    const isExperimental = context.parentURL?.includes('/react-dom-experimental/') === true;
    return next(
      isExperimental && specifier === 'react' ? 'react-experimental' : specifier,
      context,
    );
  },
});

/** `startViewTransition` is the browser's, which jsdom doesn't have. */
export const loadGestures = async (
  startViewTransition: (options: {update: () => void}) => unknown,
): Promise<{React: any; createRoot: any}> => {
  const {window} = new JSDOM('<main></main>', {pretendToBeVisual: true});
  const {document} = window;
  Object.assign(globalThis, {window, document, getComputedStyle: window.getComputedStyle});
  Object.assign(globalThis, {CSS: {escape: (name: string) => name}});
  Object.assign(document, {startViewTransition, fonts: {status: 'loaded'}});
  Object.assign(document.documentElement, {
    getAnimations: () => [],
    animate: () => ({cancel() {}}),
  });
  const {default: React} = await import('react-experimental' as string);
  const {createRoot} = await import('react-dom-experimental/client' as string);
  return {React, createRoot};
};
