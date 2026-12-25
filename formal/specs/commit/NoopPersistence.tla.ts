// @mutant react-noop-renderer/src/createReactNoop.js :: clone.hidden = true; => void 0;
// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: const forceSync = !disableSchedulerTimeoutInWorkLoop && didTimeout; => const forceSync = false; if ((lanes & 4194048) !== 0) return performWorkOnRootViaSchedulerTask.bind(null, root);
import {world} from '../../src/World.ts';
import {createNoop} from '../../src/commit-noop.ts';
import {readHow, type How} from '../../src/commit-renderers.ts';
import * as React from '../../.source/commit-noop-persistent/packages/react/src/ReactClient.js';
import * as Noop from '../../.source/commit-noop-persistent/packages/react-noop-renderer/src/ReactNoopPersistent.js';

/** `ReactNoopPersistent`, whose nodes React clones. It ends with the same nodes as `ReactNoop`. */
type Tree = 'p(a1)b' | 'bp(1a)' | 'p(b)';

const {model, flush, isIdle} = createNoop(React, Noop, 2);

export const update = (tree: Tree, how: Exclude<How, 'visible'>) => {
  model.step(() => world.event(() => model.update(tree, ...readHow(how))));
};

/** @fair */
export const run = () => model.step(() => flush());

/** Yields after each render of a component. */
export const runUntilPaint = () => model.step(() => flush(true));

export const showsOneUpdate = () => model.showsOneUpdate();
export const endsWithTheLastUpdate = () => model.endsWithTheLastUpdate();

/**
 * The work ends, and what the app asked for last stays.
 * @eventuallyAlways
 */
export const finishes = () => isIdle() && model.endsWithTheLastUpdate();
