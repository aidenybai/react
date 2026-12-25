// @mutant react-noop-renderer/src/createReactNoop.js :: state.pendingCount++; => void 0;
// @mutant react-noop-renderer/src/createReactNoop.js :: if (subscription.pendingCount === 0) { => if (false) {
import {world} from '../../src/World.ts';
import {createNoopThings} from '../../src/commit-noop.ts';
import {noop} from '../../.source/commit-noop/formal/host/NoopMutation.js';
import * as React from '../../.source/commit-noop/packages/react/src/ReactClient.js';
import * as Noop from '../../.source/commit-noop/packages/react-noop-renderer/src/ReactNoop.js';

/**
 * Commits of `ReactNoop` that wait for a `suspensey-thing`, as those with an image in a
 * `<ViewTransition>` do in a browser.
 */
// Without this every view transition throws: repros/undecided/commit-noop-view-transition.ts.
noop.passesState = false;

const limit = 2;
const {isIdle, flush, load: loadThing, update: updateTo, read} = createNoopThings(React, Noop);
let wanted = 0;
let hasUrgent = false;
let loaded: ReadonlySet<number> = new Set([0]);
/** The versions that the user has seen. */
let last = 0;

loadThing(0);
updateTo(0, 'sync');
while (!isIdle()) flush();
const look = () => {
  last = Math.max(last, read() ?? last);
};

export const update = (priority: 'transition' | 'sync') => {
  if (wanted === limit) return;
  wanted++;
  hasUrgent ||= priority === 'sync';
  world.event(() => updateTo(wanted, priority));
  look();
};

/** @fair */
export const load = (version: 1 | 2) => {
  // React asks for a thing before it can load.
  if (loaded.has(version)) return;
  loaded = new Set([...loaded, version]);
  loadThing(version);
  look();
};

/** @fair */
export const run = () => {
  flush();
  look();
};

/** @fair */
export const runTimer = () => {
  if (isIdle()) world.runTimer();
  look();
};

export const showsWhatHasLoaded = () => read() === null || loaded.has(read()!);
export const goesForward = () => read() === null || read() === last;
/** A transition keeps the previous screen instead of the fallback. */
export const keepsTheScreen = () => read() !== null || hasUrgent;

/** @eventuallyAlways */
export const finishes = () => isIdle() && read() === wanted;
