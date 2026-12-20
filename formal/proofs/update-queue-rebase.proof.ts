/**
 * Unbounded TLAPM Proof — React UpdateQueue Rebasing & Update Conservation
 *
 * Verified via `prove(await compile(...))` (unbounded inductive invariance `Spec => []Inv`).
 * Mirrors ReactFiberClassUpdateQueue.js rebasing semantics over UNBOUNDED integer counts:
 *   - Updates arrive on Sync (high priority) or Transition (low priority) lanes
 *   - A Sync-only render processes pending Sync updates; if Transition updates were skipped,
 *     the Sync updates are applied to memoizedState AND retained as rebasedHigh (lane = NoLane)
 *     above baseState so the subsequent Transition render replays them on top of skippedLow!
 *   - Proves for ALL unbounded executions:
 *       1. Conservation: baseState + skippedLow + rebasedHigh + pendingSync + pendingLow === totalDispatched
 *       2. Intermediate view consistency: memoizedState === baseState + rebasedHigh
 *       3. Complete drain confluence: when pendingSync === 0 && pendingLow === 0 && skippedLow === 0,
 *          memoizedState === totalDispatched && baseState === totalDispatched && rebasedHigh === 0!
 */

let baseState: number = 0;
let memoizedState: number = 0;
let skippedLow: number = 0;
let rebasedHigh: number = 0;
let pendingSync: number = 0;
let pendingLow: number = 0;
let totalDispatched: number = 0;

export function enqueueSyncUpdate(): void {
  pendingSync = pendingSync + 1;
  totalDispatched = totalDispatched + 1;
}

export function enqueueTransitionUpdate(): void {
  pendingLow = pendingLow + 1;
  totalDispatched = totalDispatched + 1;
}

export function renderSyncOnly(): void {
  if (pendingSync > 0) {
    if (skippedLow === 0 && pendingLow === 0) {
      baseState = baseState + pendingSync;
      memoizedState = baseState;
      rebasedHigh = 0;
      pendingSync = 0;
    } else {
      skippedLow = skippedLow + pendingLow;
      pendingLow = 0;
      rebasedHigh = rebasedHigh + pendingSync;
      memoizedState = baseState + rebasedHigh;
      pendingSync = 0;
    }
  }
}

export function renderAllLanes(): void {
  if (skippedLow > 0 || pendingLow > 0 || pendingSync > 0) {
    baseState = baseState + skippedLow + rebasedHigh + pendingLow + pendingSync;
    memoizedState = baseState;
    skippedLow = 0;
    rebasedHigh = 0;
    pendingLow = 0;
    pendingSync = 0;
  }
}

// --- Unbounded Inductive Invariants (proved for ALL integer values >= 0) ---

export function nonNegativeCounts(): boolean {
  return (
    baseState >= 0 &&
    memoizedState >= 0 &&
    skippedLow >= 0 &&
    rebasedHigh >= 0 &&
    pendingSync >= 0 &&
    pendingLow >= 0 &&
    totalDispatched >= 0
  );
}

export function updateConservation(): boolean {
  return (
    baseState + skippedLow + rebasedHigh + pendingSync + pendingLow === totalDispatched
  );
}

export function memoizedMatchesBasePlusRebased(): boolean {
  return memoizedState === baseState + rebasedHigh;
}

export function rebasedOnlyWhenSkippedExists(): boolean {
  if (skippedLow === 0) {
    return rebasedHigh === 0;
  }
  return true;
}

export function drainedQueueEqualsOracle(): boolean {
  if (pendingSync === 0 && pendingLow === 0 && skippedLow === 0) {
    return (
      memoizedState === totalDispatched &&
      baseState === totalDispatched &&
      rebasedHigh === 0
    );
  }
  return true;
}
