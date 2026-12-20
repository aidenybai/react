/**
 * Unbounded TLAPM Proof — React 4-Phase Commit Ordering, Host DOM & Effect Cleanup Invariants
 *
 * Verified via `prove(await compile(...))` (unbounded inductive invariance `Spec => []Inv`).
 * Models React's commit pipeline over unbounded commits and mount/unmount cycles:
 *   phase: 0=idle, 1=beforeMutation, 2=mutation, 3=layout, 4=passivePending
 * Proves for ALL unbounded executions:
 *   - Strict phase transitions (0 -> 1 -> 2 -> 3 -> 4 -> 0)
 *   - hostVersion === committedVersion && hostMounted === committedMounted
 *   - Ref is NEVER attached to an unmounted node; after Layout completes, mounted node has ref attached
 *   - When idle (phase === 0), unmounted node has 0 active effects and mounted node has all effects synced
 */

let phase: number = 0; // 0=idle, 1=beforeMutation, 2=mutation, 3=layout, 4=passivePending
let wipVersion: number = 1;
let wipMounted: boolean = true;

let committedVersion: number = 1;
let committedMounted: boolean = true;

let hostVersion: number = 1;
let hostMounted: boolean = true;

let refAttached: boolean = true;
let refVersion: number = 1;

let layoutEffectVersion: number = 1;
let passiveEffectVersion: number = 1;

export function stageUpdateCommit(): void {
  if (phase === 0 && committedMounted) {
    wipVersion = committedVersion + 1;
    wipMounted = true;
    phase = 1;
  }
}

export function stageUnmountCommit(): void {
  if (phase === 0 && committedMounted) {
    wipVersion = 0;
    wipMounted = false;
    phase = 1;
  }
}

export function stageRemountCommit(): void {
  if (phase === 0 && !committedMounted) {
    wipVersion = 1;
    wipMounted = true;
    phase = 1;
  }
}

export function runBeforeMutation(): void {
  if (phase === 1) {
    phase = 2;
  }
}

export function runMutation(): void {
  if (phase === 2) {
    refAttached = false;
    refVersion = 0;
    layoutEffectVersion = 0;
    hostVersion = wipVersion;
    hostMounted = wipMounted;
    committedVersion = wipVersion;
    committedMounted = wipMounted;
    phase = 3;
  }
}

export function runLayout(): void {
  if (phase === 3) {
    if (committedMounted) {
      layoutEffectVersion = committedVersion;
      refAttached = true;
      refVersion = committedVersion;
    } else {
      layoutEffectVersion = 0;
      refAttached = false;
      refVersion = 0;
    }
    phase = 4;
  }
}

export function runPassive(): void {
  if (phase === 4) {
    if (committedMounted) {
      passiveEffectVersion = committedVersion;
    } else {
      passiveEffectVersion = 0;
    }
    phase = 0;
  }
}

// --- Unbounded Inductive Invariants ---

export function validPhaseRange(): boolean {
  return (
    phase >= 0 &&
    phase <= 4 &&
    committedVersion >= 0 &&
    hostVersion >= 0 &&
    wipVersion >= 0 &&
    refVersion >= 0 &&
    layoutEffectVersion >= 0 &&
    passiveEffectVersion >= 0
  );
}

export function hostDomMatchesCommittedTree(): boolean {
  return hostVersion === committedVersion && hostMounted === committedMounted;
}

export function unmountedNeverHoldsRef(): boolean {
  if (!committedMounted) {
    return !refAttached && refVersion === 0;
  }
  return true;
}

export function refDetachedBetweenMutationAndLayout(): boolean {
  if (phase === 3) {
    return !refAttached && refVersion === 0;
  }
  return true;
}

export function mountedHoldsRefOutsideLayoutWindow(): boolean {
  if (phase !== 3 && committedMounted) {
    return refAttached && refVersion === committedVersion;
  }
  return true;
}

export function idleUnmountCleanupComplete(): boolean {
  if (phase === 0 && !committedMounted) {
    return layoutEffectVersion === 0 && passiveEffectVersion === 0;
  }
  return true;
}

export function idleMountedEffectsSynced(): boolean {
  if (phase === 0 && committedMounted) {
    return (
      layoutEffectVersion === committedVersion &&
      passiveEffectVersion === committedVersion
    );
  }
  return true;
}

export function layoutSyncedBeforePassive(): boolean {
  if (phase === 4) {
    if (committedMounted) {
      return layoutEffectVersion === committedVersion;
    }
    return layoutEffectVersion === 0;
  }
  return true;
}
