// @mutant react-reconciler/src/ReactFiberLane.js :: return set & ~subset; => return set ^ subset;
// @mutant react-reconciler/src/ReactFiberLane.js :: return (set & subset) === subset; => return (set & subset) !== 0;
// @mutant react-reconciler/src/ReactFiberLane.js :: if ((nextTransitionUpdateLane & TransitionUpdateLanes) === NoLanes) { => if (nextTransitionUpdateLane === NoLanes) {
/** The algebra of `ReactFiberLane.js`: lanes are sets, and a lane further right is more urgent. */
import '../../.source/client-browser/packages/react-reconciler/src/ReactEventPriorities.js';
import * as Lane from '../../.source/client-browser/packages/react-reconciler/src/ReactFiberLane.js';
import * as Priority from '../../.source/client-browser/packages/react-reconciler/src/ReactEventPriorities.js';
import {check} from '../../src/World.ts';

const all = Array.from({length: 31}, (_, index) => 1 << index);
const members = (set: number) => all.filter(lane => (set & lane) !== 0);
const same = (a: Array<number>, b: Array<number>) => a.join() === b.join();
/** Sets with lanes of each kind, from none to all. */
const sets = [
  0,
  ...all,
  2 | 32,
  8 | 32,
  32 | 256,
  256 | 512 | 1024,
  (1 << 18) | (1 << 19),
  (1 << 22) | (1 << 24),
  1 | (1 << 28) | (1 << 29),
  0x7fffffff,
];

type Index =
  | 0
  | 1
  | 2
  | 3
  | 4
  | 5
  | 6
  | 7
  | 8
  | 9
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16
  | 17
  | 18
  | 19;
type Half = 0 | 1;

export const actAsSets = (index: Index, half: Half) => {
  const a = sets[index * 2 + half];
  for (const b of sets) {
    const [ofA, ofB] = [members(a), members(b)];
    check(
      same(
        members(Lane.mergeLanes(a, b)),
        all.filter(lane => ofA.includes(lane) || ofB.includes(lane)),
      ),
      `merge ${a} ${b}`,
    );
    check(
      same(
        members(Lane.intersectLanes(a, b)),
        ofA.filter(lane => ofB.includes(lane)),
      ),
      `intersect ${a} ${b}`,
    );
    check(
      same(
        members(Lane.removeLanes(a, b)),
        ofA.filter(lane => !ofB.includes(lane)),
      ),
      `remove ${a} ${b}`,
    );
    check(Lane.includesSomeLane(a, b) === ofA.some(lane => ofB.includes(lane)), `some ${a} ${b}`);
    check(Lane.isSubsetOfLanes(a, b) === ofB.every(lane => ofA.includes(lane)), `subset ${a} ${b}`);
  }
};

/** The most urgent lane is a member that no other member is more urgent than. */
export const picksTheMostUrgent = (index: Index, half: Half) => {
  const set = sets[index * 2 + half];
  const lane = Lane.getHighestPriorityLane(set);
  check(lane === (members(set)[0] ?? 0), `${set} gives ${lane}`);
  if (set !== 0) {
    check(members(set).includes(1 << Lane.pickArbitraryLaneIndex(set)), `${set} has no such index`);
  }
  for (const other of all) {
    const higher = Lane.higherPriorityLane(lane, other);
    check(higher === (lane === 0 ? other : Math.min(lane, other)), `${lane} ${other}`);
  }
};

const each = (start: number, count: number) => all.slice(start, start + count);

/** Each claim gives another lane until all have had their turn. */
export const claimsInTurn = (kind: 'update' | 'deferred' | 'retry') => {
  const [claim, lanes] = {
    update: [Lane.claimNextTransitionUpdateLane, each(8, 10)] as const,
    deferred: [Lane.claimNextTransitionDeferredLane, each(18, 4)] as const,
    retry: [Lane.claimNextRetryLane, each(22, 4)] as const,
  }[kind];
  const round = () => Array.from(lanes, () => claim() as number);
  const claimed = round();
  check(
    same(
      [...claimed].sort((a, b) => a - b),
      lanes,
    ),
    `${kind} gives ${claimed}`,
  );
  check(same(round(), claimed), `${kind} has another second round`);
};

/** An event priority comes back from its lane, and a set has the priority of its most urgent lane. */
export const keepsEventPriorities = (index: Index, half: Half) => {
  const set = sets[index * 2 + half];
  const priorities: Array<number> = [
    Priority.DiscreteEventPriority,
    Priority.ContinuousEventPriority,
    Priority.DefaultEventPriority,
    Priority.IdleEventPriority,
  ];
  for (const priority of priorities) {
    check(Priority.lanesToEventPriority(priority as any) === priority, `${priority}`);
    for (const other of priorities) {
      const higher = Priority.higherEventPriority(priority as any, other as any);
      const lower = Priority.lowerEventPriority(priority as any, other as any);
      check(priorities.indexOf(higher) <= priorities.indexOf(lower), `${priority} ${other}`);
      check(same([higher, lower].sort(), [priority, other].sort()), `${priority} ${other}`);
    }
  }
  if (set === 0) return;
  const priority = Priority.lanesToEventPriority(set as any);
  check(priorities.includes(priority), `${set} has no priority`);
  check(
    priority === Priority.lanesToEventPriority(Lane.getHighestPriorityLane(set) as any),
    `${set} has another priority than its first lane`,
  );
};

/** Hydration goes before the update that needs it, so its lane is the more urgent one. */
export const hydratesFirst = (index: Index, half: Half) => {
  const lane = all[index * 2 + half];
  if (lane === undefined) return;
  const bumped = Lane.getBumpedLaneForHydrationByLane(lane);
  if (bumped === 0) return;
  check(Lane.includesOnlyHydrationLanes(bumped), `${lane} gives ${bumped}`);
  check(bumped < lane, `${lane} waits for ${bumped}`);
};

/**
 * After an error React tries all lanes once more, except when that can't help. It doesn't retry
 * work that is only for a hidden tree: repros/undecided/reconciler-hidden-tree-keeps-race.ts.
 */
export const retriesAfterAnError = (index: Index, half: Half) => {
  const pending = sets[index * 2 + half];
  const offscreen = 1 << 29;
  for (const attempted of sets) {
    for (const errorRecoveryDisabledLanes of [0, 32, 256]) {
      const root: any = {pendingLanes: pending, errorRecoveryDisabledLanes};
      const lanes = Lane.getLanesToRetrySynchronouslyOnError(root, attempted);
      if ((attempted & errorRecoveryDisabledLanes) !== 0) {
        check(lanes === 0, `${attempted} is tried again`);
      } else if (pending !== offscreen) {
        check(same(members(lanes), members(pending & ~offscreen)), `${pending} retries ${lanes}`);
      }
    }
  }
};
