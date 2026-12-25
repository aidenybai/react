// The Navigation API is a model here, of what its standard says: one navigation at a time, a new one
// aborts the one before and `navigateerror` tells it, and one that is intercepted lasts as long as
// the promise of its handler. React only starts this indicator in experimental builds.
// @mutant react-dom/src/client/ReactDOMDefaultTransitionIndicator.js :: if (navigation.transition) { => if (false) {
// @mutant react-dom/src/client/ReactDOMDefaultTransitionIndicator.js :: setTimeout(startFakeNavigation, 20); => void 0;
import {world} from '../../src/dom.ts';
import {defaultOnDefaultTransitionIndicator} from '../../.source/dom/packages/react-dom/src/client/ReactDOMDefaultTransitionIndicator.js';

type Kind = 'none' | 'app' | 'react';

const limit = 2;
let navigations = 0;
let failed = 0;
let isDone = false;

let listeners: ReadonlyArray<readonly [string, (event: any) => void]> = [];
let ongoing: Kind = 'none';
/** Tells a navigation from the next one. */
let current = 0;

const tell = (type: string, event: object) => {
  for (const [name, listener] of listeners) if (name === type) listener(event);
};
const finish = (type: 'navigatesuccess' | 'navigateerror') => {
  ongoing = 'none';
  navigation.transition = null;
  tell(type, {});
};
const start = (kind: Kind, info: unknown) => {
  if (ongoing !== 'none') {
    if (ongoing === 'app') failed++;
    finish('navigateerror');
  }
  ongoing = kind;
  const id = ++current;
  navigation.transition = {};
  tell('navigate', {
    canIntercept: true,
    info,
    // The promise of React resolves when it calls `resolve`, so there is no need for a real one.
    intercept: ({handler}: {handler: () => unknown}) => {
      const NativePromise = globalThis.Promise;
      const Thenable = function (run: (resolve: () => void) => void) {
        run(() =>
          queueMicrotask(() => {
            if (id === current && ongoing === kind) finish('navigatesuccess');
          }),
        );
      };
      Object.assign(globalThis, {Promise: Thenable});
      try {
        handler();
      } finally {
        Object.assign(globalThis, {Promise: NativePromise});
      }
    },
  });
};
const navigation = {
  transition: null as object | null,
  currentEntry: {url: '/', getState: () => null},
  addEventListener: (type: string, listener: (event: any) => void) => {
    listeners = [...listeners, [type, listener]];
  },
  removeEventListener: (type: string, listener: (event: any) => void) => {
    listeners = listeners.filter(entry => entry[0] !== type || entry[1] !== listener);
  },
  navigate: (_url: string, {info}: {info: unknown}) => start('react', info),
};
Object.assign(globalThis, {navigation});

const stop = defaultOnDefaultTransitionIndicator() as () => void;

export const navigate = () => {
  if (navigations === limit) return;
  navigations++;
  world.event(() => start('app', undefined));
};

export const arrive = () => {
  if (ongoing === 'app') world.event(() => finish('navigatesuccess'));
};

export const end = () => {
  if (isDone) return;
  isDone = true;
  world.event(stop);
};

/** @fair */
export const wait = () => {
  world.runTimer();
};

export const leavesNothing = () => !isDone || listeners.length === 0;

/** @alwaysEventually */
export const settles = () => world.timers.length === 0 && (isDone || ongoing !== 'none');

/** @refines ./Indicator.tla */
export const refinesIndicator = () => ({isDone, ongoing: ongoing as string, navigations, failed});
