/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The experimental build of React DOM on jsdom, for repros of gesture
 * transitions and the default indicator. Only that build has them.
 */
import {registerHooks} from 'node:module';

// `package.json` has the build next to the canary build, under other names. Its React DOM asks for
// `react`, which would be the canary build.
registerHooks({
  resolve: (specifier, context, next) => {
    const isExperimental = context.parentURL?.includes('/react-dom-experimental/') === true;
    return next(
      isExperimental && specifier === 'react' ? 'react-experimental' : specifier,
      context,
    );
  },
});

/** What React asks of a browser that jsdom doesn't have. The view transitions animate nothing. */
export const loadGestures = async () => {
  const {JSDOM} = await import('jsdom' as string);
  const {window} = new JSDOM('<div id="root"></div>');
  const {document} = window;
  /** The view transitions that nothing has stopped yet. */
  const running = new Set<object>();
  document.startViewTransition = ({update}: {update: () => void}) => {
    let finish = () => {};
    const finished = new Promise<void>(resolve => {
      finish = resolve;
    });
    const ready = Promise.resolve().then(update);
    const transition = {
      ready,
      finished,
      skipTransition: () => {
        running.delete(transition);
        finish();
      },
    };
    running.add(transition);
    return transition;
  };
  document.fonts = {status: 'loaded'};
  window.Element.prototype.getAnimations = () => [];
  window.Element.prototype.animate = () => ({cancel() {}, pause() {}});
  class DOMRect {
    constructor(x: number, y: number, width: number, height: number) {
      Object.assign(this, {x, y, width, height});
    }
  }
  Object.assign(globalThis, {
    window,
    document,
    DOMRect,
    CSS: {escape: (name: string) => name},
    getComputedStyle: window.getComputedStyle.bind(window),
    innerWidth: 800,
    innerHeight: 800,
  });
  const {default: React} = await import('react-experimental' as string);
  const {createRoot} = await import('react-dom-experimental/client' as string);
  const root = createRoot(document.getElementById('root'));
  return {React, root, countRunning: () => running.size};
};

/** A root that counts the default transition indicators that go on. */
export const loadIndicator = async () => {
  const {JSDOM} = await import('jsdom' as string);
  const {window} = new JSDOM('<div id="root"></div>');
  Object.assign(globalThis, {window, document: window.document});
  const {default: React} = await import('react-experimental' as string);
  const {createRoot} = await import('react-dom-experimental/client' as string);
  let indicators = 0;
  const root = createRoot(document.getElementById('root'), {
    onDefaultTransitionIndicator: () => {
      indicators++;
      return () => {
        indicators--;
      };
    },
  });
  return {React, root, count: () => indicators};
};

/** A gesture that stays at its start, so its release goes back to the state from before. */
export const createTimeline = () => ({currentTime: 0, animate: () => () => {}});

/** Long enough for React to finish everything. */
export const settle = () => new Promise(resolve => setTimeout(resolve, 50));
