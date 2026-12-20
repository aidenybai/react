/**
 * Layer 4 — Shared Commit Phase & Effect Lifecycle Engine
 *
 * Imports Layers 0 & 1:
 *   - ../core/flags.ts
 *   - ../core/work-tags.ts
 *   - ../core/fiber.ts
 *   - ../state/hooks.ts
 *
 * Single source of truth mirrored from:
 *   packages/react-reconciler/src/ReactFiberCommitWork.js
 *   packages/react-reconciler/src/ReactFiberCommitEffects.js
 *   packages/react-reconciler/src/ReactFiberWorkLoop.js (commitRootImpl, flushPassiveEffectsImpl)
 *
 * Models all 4 commit phases in strict order:
 *   1. BeforeMutation (Snapshot)
 *   2. Mutation (Placement / Update / ChildDeletion, ref detach, insertion effects, layout destroy, host DOM update)
 *   3. Layout (ref attach, layout effect create)
 *   4. Passive (destroy ALL stale/unmounted passive effects BEFORE creating new passive effects)
 */

import {
  bubbleProperties,
  createDoubleBufferedTree,
  createFiber,
  type DoubleBufferedTree,
  prepareWorkInProgressTree,
  swapCurrentAndWip,
} from "../core/fiber.ts";
import {
  BeforeMutationMask,
  ChildDeletion,
  HookInsertion,
  HookLayout,
  HookPassive,
  LayoutMask,
  MutationMask,
  NoFlags,
  Passive,
  PassiveMask,
  Placement,
  Ref,
  Snapshot,
  Update,
} from "../core/flags.ts";
import { FunctionComponent, HostComponent, HostRoot } from "../core/work-tags.ts";
import {
  createEffectSlot,
  type EffectHookSlot,
  hasPendingEffect,
  scheduleEffect,
} from "../state/hooks.ts";

export type CommitPhase =
  | "idle"
  | "beforeMutation"
  | "mutation"
  | "layout"
  | "passivePending";

export interface CommitEngineState {
  tree: DoubleBufferedTree;
  phase: CommitPhase;
  /** Phase sequence counter within current commit: 0=idle, 1=beforeMut, 2=mut, 3=layout, 4=passive */
  phaseStep: number;
  phaseOrderViolated: boolean;
  /** Host DOM mirror for node 1 (Component) and node 2 (Host leaf) */
  hostMounted: boolean[];
  hostValues: number[];
  /** Ref tracking for Host leaf (node 2) */
  refAttached: boolean;
  refValue: number;
  refDetachedBeforeMutation: boolean;
  /** Effect hook slots on FunctionComponent (node 1) */
  insertionEffect: EffectHookSlot;
  layoutEffect: EffectHookSlot;
  passiveEffect: EffectHookSlot;
  /** Tracks whether destroy ran strictly before create on every effect update */
  destroyBeforeCreateOk: boolean;
  /** Tracks whether passive effects ran strictly after layout effects */
  effectPhaseOrderOk: boolean;
  snapshotCaptured: boolean;
  versionCounter: number;
}

export function createCommitEngine(): CommitEngineState {
  const nodes = [
    createFiber(0, HostRoot, -1, [1], 0),
    createFiber(1, FunctionComponent, 0, [2], 1),
    createFiber(2, HostComponent, 1, [], 1),
  ];
  const insertion = createEffectSlot(HookInsertion);
  insertion.mountedVersion = 1;
  insertion.pendingVersion = 1;
  const layout = createEffectSlot(HookLayout);
  layout.mountedVersion = 1;
  layout.pendingVersion = 1;
  const passive = createEffectSlot(HookPassive);
  passive.mountedVersion = 1;
  passive.pendingVersion = 1;

  return {
    tree: createDoubleBufferedTree(nodes),
    phase: "idle",
    phaseStep: 0,
    phaseOrderViolated: false,
    hostMounted: [true, true, true],
    hostValues: [0, 1, 1],
    refAttached: true,
    refValue: 1,
    refDetachedBeforeMutation: true,
    insertionEffect: insertion,
    layoutEffect: layout,
    passiveEffect: passive,
    destroyBeforeCreateOk: true,
    effectPhaseOrderOk: true,
    snapshotCaptured: false,
    versionCounter: 1,
  };
}

/**
 * Stages a finished WIP render (update, unmount, or remount) ready to enter commitRootImpl.
 * Mirrors React flushing any pending passive effects before starting a new commit.
 */
export function stageRenderForCommit(
  engine: CommitEngineState,
  kind: "update" | "unmount" | "remount",
): void {
  if (engine.phase === "passivePending") {
    // React synchronously flushes pending passive effects before starting a new commit
    flushPassiveEffects(engine);
  }
  if (engine.phase !== "idle") {
    return;
  }

  prepareWorkInProgressTree(engine.tree);
  const comp = engine.tree.wip[1];
  const leaf = engine.tree.wip[2];

  if (kind === "update") {
    if (!comp.mounted) {
      engine.tree.wipActive = false;
      return;
    }
    const nextVer = engine.versionCounter < 3 ? engine.versionCounter + 1 : 1;
    engine.versionCounter = nextVer;
    comp.memoizedValue = nextVer;
    leaf.memoizedValue = nextVer;
    comp.flags = Snapshot | Update | Passive;
    leaf.flags = Update | Ref;
    scheduleEffect(engine.insertionEffect, nextVer);
    scheduleEffect(engine.layoutEffect, nextVer);
    scheduleEffect(engine.passiveEffect, nextVer);
  } else if (kind === "unmount") {
    if (!comp.mounted) {
      engine.tree.wipActive = false;
      return;
    }
    comp.mounted = false;
    leaf.mounted = false;
    comp.memoizedValue = 0;
    leaf.memoizedValue = 0;
    engine.tree.wip[0].flags = ChildDeletion;
    comp.flags = ChildDeletion | Passive;
    leaf.flags = ChildDeletion | Ref;
    scheduleEffect(engine.insertionEffect, 0);
    scheduleEffect(engine.layoutEffect, 0);
    scheduleEffect(engine.passiveEffect, 0);
  } else {
    // remount
    if (comp.mounted) {
      engine.tree.wipActive = false;
      return;
    }
    const nextVer = engine.versionCounter < 3 ? engine.versionCounter + 1 : 1;
    engine.versionCounter = nextVer;
    comp.mounted = true;
    leaf.mounted = true;
    comp.memoizedValue = nextVer;
    leaf.memoizedValue = nextVer;
    comp.flags = Placement | Update | Passive;
    leaf.flags = Placement | Ref;
    scheduleEffect(engine.insertionEffect, nextVer);
    scheduleEffect(engine.layoutEffect, nextVer);
    scheduleEffect(engine.passiveEffect, nextVer);
  }

  for (let i = engine.tree.wip.length - 1; i >= 0; i--) {
    bubbleProperties(engine.tree.wip, i);
  }

  engine.phase = "beforeMutation";
  engine.phaseStep = 0;
  engine.snapshotCaptured = false;
}

/**
 * Phase 1: commitBeforeMutationEffects (Snapshot).
 */
export function runBeforeMutationPhase(engine: CommitEngineState): void {
  if (engine.phase !== "beforeMutation") {
    return;
  }
  if (engine.phaseStep !== 0) {
    engine.phaseOrderViolated = true;
  }
  const rootWip = engine.tree.wip[0];
  if (((rootWip.flags | rootWip.subtreeFlags) & BeforeMutationMask) !== NoFlags) {
    engine.snapshotCaptured = true;
  }
  engine.phaseStep = 1;
  engine.phase = "mutation";
}

/**
 * Phase 2: commitMutationEffects (MutationMask):
 *   1. Detach refs before host mutations
 *   2. Destroy old layout effects & unmount/remount insertion effects
 *   3. Apply Host DOM placements / updates / deletions
 *   4. Swap root.current = finishedWork
 */
export function runMutationPhase(engine: CommitEngineState): void {
  if (engine.phase !== "mutation") {
    return;
  }
  if (engine.phaseStep !== 1) {
    engine.phaseOrderViolated = true;
  }

  const rootWip = engine.tree.wip[0];
  const compWip = engine.tree.wip[1];
  const leafWip = engine.tree.wip[2];
  const hasMutation = ((rootWip.flags | rootWip.subtreeFlags) & MutationMask) !== NoFlags;

  if (hasMutation) {
    // Step 2a: Detach old ref BEFORE mutating DOM / unmounting
    if ((leafWip.flags & (Ref | ChildDeletion)) !== NoFlags) {
      engine.refAttached = false;
      engine.refValue = 0;
      engine.refDetachedBeforeMutation = true;
    }

    // Step 2b: Insertion effects (destroy old -> create new if mounted)
    if (hasPendingEffect(engine.insertionEffect)) {
      engine.insertionEffect.mountedVersion = 0; // destroy
      if (compWip.mounted) {
        engine.insertionEffect.mountedVersion = engine.insertionEffect.pendingVersion;
      }
      scheduleEffect(engine.insertionEffect, engine.insertionEffect.mountedVersion);
    }

    // Step 2c: Destroy old Layout effects BEFORE DOM swap / unmount
    if (hasPendingEffect(engine.layoutEffect) && engine.layoutEffect.mountedVersion !== 0) {
      engine.layoutEffect.mountedVersion = 0;
    }

    // Step 2d: Mutate Host DOM mirror to match finishedWork
    for (let i = 0; i < engine.tree.wip.length; i++) {
      engine.hostMounted[i] = engine.tree.wip[i].mounted;
      engine.hostValues[i] = engine.tree.wip[i].memoizedValue;
    }
  }

  // Step 2e: Swap current <-> wip (ReactFiberWorkLoop.js: root.current = finishedWork)
  swapCurrentAndWip(engine.tree);
  engine.phaseStep = 2;
  engine.phase = "layout";
}

/**
 * Phase 3: commitLayoutEffects (LayoutMask):
 *   1. Create layout effects (after destroy in mutation & after insertion effects!)
 *   2. Attach refs for mounted nodes
 */
export function runLayoutPhase(engine: CommitEngineState): void {
  if (engine.phase !== "layout") {
    return;
  }
  if (engine.phaseStep !== 2) {
    engine.phaseOrderViolated = true;
  }

  const rootCur = engine.tree.current[0];
  const compCur = engine.tree.current[1];
  const leafCur = engine.tree.current[2];
  const hasLayout = ((rootCur.flags | rootCur.subtreeFlags) & LayoutMask) !== NoFlags;

  if (hasLayout) {
    // Insertion effect MUST already be at target version before Layout runs
    if (compCur.mounted && engine.insertionEffect.mountedVersion !== compCur.memoizedValue) {
      engine.effectPhaseOrderOk = false;
    }
    // Layout effect create (destroy already ran during Mutation)
    if (hasPendingEffect(engine.layoutEffect)) {
      if (engine.layoutEffect.mountedVersion !== 0) {
        engine.destroyBeforeCreateOk = false;
      }
      if (compCur.mounted) {
        engine.layoutEffect.mountedVersion = engine.layoutEffect.pendingVersion;
      }
      scheduleEffect(engine.layoutEffect, engine.layoutEffect.mountedVersion);
    }

    // Attach ref ONLY if mounted
    if ((leafCur.flags & Ref) !== NoFlags && leafCur.mounted) {
      engine.refAttached = true;
      engine.refValue = leafCur.memoizedValue;
    }
  }

  const hasPassive = ((rootCur.flags | rootCur.subtreeFlags) & PassiveMask) !== NoFlags;
  engine.phaseStep = 3;
  if (hasPassive) {
    engine.phase = "passivePending";
  } else {
    clearCommittedFlags(engine);
    engine.phaseStep = 0;
    engine.phase = "idle";
  }
}

/**
 * Phase 4: flushPassiveEffectsImpl (PassiveMask):
 *   1. Destroy all stale/unmounted passive effects FIRST
 *   2. Create new passive effects for mounted fibers SECOND
 */
export function flushPassiveEffects(engine: CommitEngineState): void {
  if (engine.phase !== "passivePending") {
    return;
  }
  if (engine.phaseStep !== 3) {
    engine.phaseOrderViolated = true;
  }

  const compCur = engine.tree.current[1];
  // Layout effects MUST already match committed version before Passive runs
  if (compCur.mounted && engine.layoutEffect.mountedVersion !== compCur.memoizedValue) {
    engine.effectPhaseOrderOk = false;
  }

  // Pass 1: Unmount / destroy all old passive effects
  if (hasPendingEffect(engine.passiveEffect)) {
    engine.passiveEffect.mountedVersion = 0;
    // Pass 2: Mount / create new passive effect if fiber is still mounted
    if (compCur.mounted) {
      engine.passiveEffect.mountedVersion = engine.passiveEffect.pendingVersion;
    }
    scheduleEffect(engine.passiveEffect, engine.passiveEffect.mountedVersion);
  }

  clearCommittedFlags(engine);
  engine.phaseStep = 0;
  engine.phase = "idle";
}

function clearCommittedFlags(engine: CommitEngineState): void {
  for (let i = 0; i < engine.tree.current.length; i++) {
    engine.tree.current[i].flags = NoFlags;
    engine.tree.current[i].subtreeFlags = NoFlags;
  }
}
