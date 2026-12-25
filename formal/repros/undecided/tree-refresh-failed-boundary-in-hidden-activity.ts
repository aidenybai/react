/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * Fast Refresh renders the children of an error boundary again after an edit, so
 * that a fixed error goes away (`ReactFresh-test.js`: "remounts a failed error
 * boundary"). It doesn't for a boundary in a hidden Activity. The fallback stays
 * after the fix, also once the Activity is visible.
 *
 * React remembers which boundaries failed in the callback of the update that
 * catches the error, and callbacks in a hidden tree wait until it is visible.
 *
 * Undecided because it is only in development, and nothing says that a hidden
 * tree takes part.
 */
import {Activity, Component, createElement as h} from 'react';
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<div id="root"></div>');
/** What `react-refresh/runtime` uses of the renderer. */
let renderer: any = null;
let fiberRoot: any = null;
Object.assign(globalThis, {
  window,
  document: window.document,
  __REACT_DEVTOOLS_GLOBAL_HOOK__: {
    supportsFiber: true,
    inject: (given: unknown) => {
      renderer = given;
      return 1;
    },
    onCommitFiberRoot: (_id: number, root: unknown) => {
      fiberRoot = root;
    },
    onCommitFiberUnmount: () => {},
    onPostCommitFiberRoot: () => {},
    onScheduleFiberRoot: () => {},
    checkDCE: () => {},
  },
});
Object.assign(window, {
  __REACT_DEVTOOLS_GLOBAL_HOOK__: (globalThis as any).__REACT_DEVTOOLS_GLOBAL_HOOK__,
});
console.error = () => {};
const {createRoot} = await import('react-dom/client');
const sleep = (milliseconds: number) => new Promise(resolve => setTimeout(resolve, milliseconds));

class Boundary extends Component {
  state = {hasFailed: false};
  static getDerivedStateFromError() {
    return {hasFailed: true};
  }
  render() {
    return this.state.hasFailed ? 'fallback' : (this as any).props.children;
  }
}

const refresh = async (mode: 'visible' | 'hidden') => {
  const Broken = () => {
    throw new Error('An error to fix');
  };
  const Fixed = () => 'fixed';
  const family = {current: Broken as unknown};
  renderer.setRefreshHandler((type: unknown) =>
    type === Broken || type === Fixed ? family : undefined,
  );
  const container = document.createElement('div');
  const root = createRoot(container);
  const app = (now: string) => h(Activity, {mode: now}, h('p', null, h(Boundary, null, h(Broken))));
  root.render(app(mode));
  await sleep(100);
  family.current = Fixed;
  renderer.scheduleRefresh(fiberRoot, {
    updatedFamilies: new Set([family]),
    staleFamilies: new Set(),
  });
  await sleep(100);
  root.render(app('visible'));
  await sleep(100);
  return container.textContent;
};

const visible = await refresh('visible');
const hidden = await refresh('hidden');
console.log(`After the fix, a visible boundary shows ${visible} and a hidden one ${hidden}.`);
process.exit(visible === 'fixed' && hidden !== 'fixed' ? 1 : 0);
