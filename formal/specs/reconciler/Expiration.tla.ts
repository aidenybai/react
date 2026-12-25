// @mutant react-reconciler/src/ReactFiberLane.js :: : pendingLanes & ~RetryLanes; => : pendingLanes & ~UpdateLanes;
// @mutant react-reconciler/src/ReactFiberLane.js :: root.expiredLanes |= lane; => root.expiredLanes |= pendingLanes;
// @mutant react-reconciler/src/ReactFiberLane.js :: root.expiredLanes &= remainingLanes; => root.expiredLanes &= previouslyPendingLanes;
/**
 * No lane starves: "Check if any lanes are being starved by other work. If so,
 * mark them as expired so we know to work on those next."
 */
// This module and that of the lanes import each other, and only this order loads them.
import '../../.source/client-browser/packages/react-reconciler/src/ReactEventPriorities.js';
import * as Lane from '../../.source/client-browser/packages/react-reconciler/src/ReactFiberLane.js';

const lanes = {input: 8, transition: 256, retry: 1 << 22} as const;
type Name = keyof typeof lanes;
const names = Object.keys(lanes) as Array<Name>;

/** The short wait of an event of the user, in milliseconds. */
const unit = 250;
let now = 1;
let ticks = 0;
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

export const tick = (step: 1 | 20) => {
  if (ticks === 2) return;
  ticks++;
  now += step;
};

export const update = (name: Name) => {
  Lane.markRootUpdated(root, lanes[name]);
};

const namesOf = (set: number) => new Set(names.filter(name => (set & lanes[name]) !== 0));

const deadlineOf = (name: Name) => {
  const time = root.expirationTimes[Lane.pickArbitraryLaneIndex(lanes[name])];
  return time === -1 ? 0 : time / unit;
};

/** The lanes that React left without a deadline, or didn't expire in time. */
let starved: Array<Name> = [];

/** The refinement allows a `mark` that does nothing, so this looks at the result. */
export const mark = () => {
  const late = names.filter(name => deadlineOf(name) !== 0 && deadlineOf(name) <= now);
  Lane.markStarvedLanesAsExpired(root, now * unit);
  const ready = namesOf(root.pendingLanes & ~(root.suspendedLanes & ~root.pingedLanes));
  starved = names.filter(
    name =>
      (late.includes(name) && (root.expiredLanes & lanes[name]) === 0) ||
      (name !== 'retry' && ready.has(name) && deadlineOf(name) === 0),
  );
};

export const suspend = (name: Name) => {
  if ((root.pendingLanes & lanes[name]) !== 0)
    Lane.markRootSuspended(root, lanes[name], 0, 0, true);
};

export const ping = (name: Name) => {
  Lane.markRootPinged(root, lanes[name]);
};

export const finish = (name: Name) => {
  const lane = lanes[name];
  if ((root.pendingLanes & lane) !== 0)
    Lane.markRootFinished(root, lane, lane, root.pendingLanes & ~lane, 0, 0, 0);
};

export const noneStarves = () => starved.length === 0;

/** An expired lane is rendered without a pause. */
export const expiredLanesDontYield = () =>
  names.every(
    name =>
      Lane.includesExpiredLane(root, lanes[name]) === ((root.expiredLanes & lanes[name]) !== 0),
  );

/** @refines ./Expiration.tla */
export const refinesExpiration = () => ({
  now,
  pending: namesOf(root.pendingLanes),
  waiting: namesOf(root.suspendedLanes & ~root.pingedLanes),
  deadline: {
    input: deadlineOf('input'),
    transition: deadlineOf('transition'),
    retry: deadlineOf('retry'),
  },
  expired: namesOf(root.expiredLanes),
});
