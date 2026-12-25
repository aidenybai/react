// @mutant react-reconciler/src/ReactFiberLane.js :: entangledLanes |= entanglements[index] & root.pendingLanes; => entangledLanes |= NoLanes;
// @mutant react-reconciler/src/ReactFiberLane.js :: const rootEntangledLanes = (root.entangledLanes |= entangledLanes); => const rootEntangledLanes = (root.entangledLanes = entangledLanes);
// @mutant react-reconciler/src/ReactFiberLane.js :: entanglements[index] = NoLanes; => entanglements[index] |= NoLanes;
/** The entanglements of `ReactFiberLane.js` on a root of its own, in every order of calls. */
// This module and that of the lanes import each other, and only this order loads them.
import '../../.source/client-browser/packages/react-reconciler/src/ReactEventPriorities.js';
import * as Lane from '../../.source/client-browser/packages/react-reconciler/src/ReactFiberLane.js';

const lanes = {first: 256, second: 512, third: 1024} as const;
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
/** The sets of pending lanes that have to commit together, without overlap. */
let classes: Array<Array<Name>> = [];

const inOrder = (set: Iterable<Name>) => {
  const members = new Set(set);
  return names.filter(name => members.has(name));
};
const sorted = (sets: Array<Array<Name>>) => sets.sort((a, b) => (a.join() < b.join() ? -1 : 1));
const laneOf = (set: Array<Name>) => set.reduce((all, name) => all | lanes[name], 0);

export const update = (name: Name) => {
  Lane.markRootUpdated(root, lanes[name]);
};

export const entangle = (without: 'none' | Name) => {
  const chosen = names.filter(name => name !== without);
  if ((root.pendingLanes & laneOf(chosen)) !== laneOf(chosen)) return;
  Lane.markRootEntangled(root, laneOf(chosen));
  const touched = classes.filter(members => members.some(name => chosen.includes(name)));
  classes = sorted([
    ...classes.filter(members => !touched.includes(members)),
    inOrder([...chosen, ...touched.flat()]),
  ]);
};

/** A render of some lanes takes what is entangled with them. Some may stay pending after it. */
export const commit = (name: Name, remaining: 'none' | Name) => {
  if ((root.pendingLanes & lanes[name]) === 0) return;
  const rendered = Lane.getEntangledLanes(root, lanes[name]);
  const left = remaining === 'none' ? 0 : rendered & root.pendingLanes & lanes[remaining];
  const pending = (root.pendingLanes & ~rendered) | left;
  Lane.markRootFinished(root, lanes[name], rendered, pending, 0, 0, 0);
  classes = sorted(
    classes
      .map(members => members.filter(member => (pending & lanes[member]) !== 0))
      .filter(members => members.length > 0),
  );
};

/** "We will render both at the same time." */
export const rendersMatesTogether = () =>
  classes.every(members =>
    members.every(name => {
      const rendered = Lane.getEntangledLanes(root, lanes[name]);
      return members.every(other => (rendered & lanes[other]) !== 0);
    }),
  );

const namesOf = (set: number) => new Set(names.filter(name => (set & lanes[name]) !== 0));
const eachLane = (get: (name: Name) => Set<Name>) => ({
  first: get('first'),
  second: get('second'),
  third: get('third'),
});

/** @refines ./Entangle.tla */
export const refinesEntangle = () => ({
  pending: namesOf(root.pendingLanes),
  entangled: namesOf(root.entangledLanes),
  rows: eachLane(name => namesOf(root.entanglements[Math.log2(lanes[name])])),
  mates: eachLane(name => new Set(classes.find(members => members.includes(name)) ?? [])),
});
