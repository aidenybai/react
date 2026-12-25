// @mutant react-reconciler/src/ReactFiberLane.js :: root.pingedLanes |= root.suspendedLanes & pingedLanes; => root.pingedLanes |= pingedLanes;
// @mutant react-reconciler/src/ReactFiberLane.js :: root.pingedLanes &= ~suspendedLanes; => root.pingedLanes = NoLanes;
// @mutant react-reconciler/src/ReactFiberLane.js :: const lanesToPrewarm = nonIdlePendingLanes & ~warmLanes; => const lanesToPrewarm = NoLanes;
// @mutant react-reconciler/src/ReactFiberLane.js :: root.suspendedLanes |= freshlySpawnedRetryLanes; => root.suspendedLanes |= suspendedRetryLanes;
// @mutant react-reconciler/src/ReactFiberLane.js :: if (updateLane !== IdleLane) { => if (updateLane === IdleLane) {
/** The bookkeeping of `ReactFiberLane.js` on a root of its own, in every order of calls. */
// This module and that of the lanes import each other, and only this order loads them.
import '../../.source/client-browser/packages/react-reconciler/src/ReactEventPriorities.js';
import * as Lane from '../../.source/client-browser/packages/react-reconciler/src/ReactFiberLane.js';

const lanes = {default: 32, transition: 256, retry: 1 << 22, idle: 1 << 28} as const;
type Name = keyof typeof lanes;
const names = Object.keys(lanes) as Array<Name>;

const root: any = {
  pendingLanes: 0,
  suspendedLanes: 0,
  pingedLanes: 0,
  warmLanes: 0,
  expiredLanes: 0,
  errorRecoveryDisabledLanes: 0,
  shellSuspendCounter: 0,
  entangledLanes: 0,
  entanglements: Lane.createLaneMap(0),
  expirationTimes: Lane.createLaneMap(-1),
  hiddenUpdates: Lane.createLaneMap(null),
};
let rendering = 0;

/** @fair */
export const render = () => {
  if (rendering === 0) rendering = Lane.getNextLanes(root, 0, false);
};

export const update = (name: Name) => {
  Lane.markRootUpdated(root, lanes[name]);
};

export const suspend = (isWhole: boolean) => {
  if (rendering === 0) return;
  Lane.markRootSuspended(root, rendering, 0, 0, isWhole);
  rendering = 0;
};

export const ping = (name: Name) => {
  Lane.markRootPinged(root, lanes[name]);
};

/**
 * Commits the render. With a new fallback, it leaves a retry for its content.
 *
 * @fair
 */
export const finish = (fallback: 'none' | 'new' | 'after an update') => {
  if (rendering === 0) return;
  const spawned = fallback === 'none' ? 0 : lanes.retry;
  const updated = fallback === 'after an update' ? lanes.default : 0;
  const remaining = (root.pendingLanes & ~rendering) | spawned;
  Lane.markRootFinished(root, rendering, rendering, remaining, 0, updated, spawned);
  rendering = 0;
};

/** "If there's higher priority work, interrupt": a render goes on unless a lane before it is ready. */
export const interruptsOnlyForUrgentWork = () => {
  if (rendering === 0) return true;
  const next = Lane.getNextLanes(root, rendering, false);
  return next === rendering || next < rendering || (root.suspendedLanes & rendering) !== 0;
};

const isRendering = () => rendering !== 0;
/** "Do not work on any idle work until all the non-idle work has finished, even if the work is suspended." */
const relevant = () => root.pendingLanes & ~lanes.idle || root.pendingLanes;

/** @leadsTo isRendering */
export const isReady = () => (relevant() & ~root.suspendedLanes) !== 0;

/**
 * Also work that waits for data is rendered, until all of its tree was tried.
 *
 * @leadsTo isRendering
 */
export const isCold = () => (relevant() & ~root.warmLanes) !== 0;

const namesOf = (set: number) => new Set(names.filter(name => (set & lanes[name]) !== 0));

/** @refines ./Lanes.tla */
export const refinesLanes = () => ({
  pending: namesOf(root.pendingLanes),
  suspended: namesOf(root.suspendedLanes),
  pinged: namesOf(root.pingedLanes),
  warm: namesOf(root.warmLanes),
  rendering: namesOf(rendering),
});
