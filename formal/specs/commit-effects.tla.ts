/**
 * Layer 4 Spec — Commit Phase Ordering, Ref Lifecycle, Effect Cleanup & Host DOM Consistency
 *
 * Imports shared modules directly from:
 *   - ../core/flags.ts
 *   - ../core/fiber.ts
 *   - ../state/hooks.ts
 *   - ../commit/commit-phase.ts
 *
 * Verifies:
 *   - Strict 4-phase ordering (BeforeMutation -> Mutation -> Layout -> Passive)
 *   - Insertion -> Layout -> Passive hook execution ordering
 *   - Destroy-before-create ordering across updates, unmounts, and remounts
 *   - Ref detach-before-attach & unmounted nodes never retain stale refs
 *   - Unmount cleanup completeness (zero leaked effects when unmounted & idle)
 *   - Host DOM mirror ALWAYS equals committed current fiber tree once Mutation finishes
 */

import {
  type CommitEngineState,
  createCommitEngine,
  flushPassiveEffects,
  runBeforeMutationPhase,
  runLayoutPhase,
  runMutationPhase,
  stageRenderForCommit,
} from "../commit/commit-phase.ts";

let engine: CommitEngineState = createCommitEngine();

export function stageUpdate(): void {
  stageRenderForCommit(engine, "update");
}

export function stageUnmount(): void {
  stageRenderForCommit(engine, "unmount");
}

export function stageRemount(): void {
  stageRenderForCommit(engine, "remount");
}

export function stepBeforeMutation(): void {
  runBeforeMutationPhase(engine);
}

export function stepMutation(): void {
  runMutationPhase(engine);
}

export function stepLayout(): void {
  runLayoutPhase(engine);
}

export function stepPassive(): void {
  flushPassiveEffects(engine);
}

// --- Invariants ---

export function strictCommitPhaseOrder(): boolean {
  return (
    !engine.phaseOrderViolated &&
    engine.destroyBeforeCreateOk &&
    engine.effectPhaseOrderOk &&
    engine.refDetachedBeforeMutation
  );
}

/**
 * Whenever Mutation has completed (layout, passivePending, or idle), the Host DOM
 * ALWAYS matches the committed `current` Fiber tree node-for-node.
 */
export function hostDomMatchesCommittedFiberTree(): boolean {
  if (engine.phase === "beforeMutation" || engine.phase === "mutation") {
    return true;
  }
  for (let i = 0; i < engine.tree.current.length; i++) {
    const fiber = engine.tree.current[i];
    if (
      engine.hostMounted[i] !== fiber.mounted ||
      engine.hostValues[i] !== fiber.memoizedValue
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Ref soundness:
 * - During layout/passive/idle, an unmounted leaf NEVER has an attached ref.
 * - After layout completes (passivePending or idle), a mounted leaf ALWAYS has its ref
 *   attached to the exact committed value.
 */
export function refLifecycleSound(): boolean {
  const leaf = engine.tree.current[2];
  if (engine.phase === "passivePending" || engine.phase === "idle") {
    if (!leaf.mounted) {
      return !engine.refAttached && engine.refValue === 0;
    }
    return engine.refAttached && engine.refValue === leaf.memoizedValue;
  }
  if (engine.phase === "layout") {
    // Between Mutation and Layout, ref was detached if it changed
    return !leaf.mounted ? !engine.refAttached : true;
  }
  return true;
}

/**
 * Unmount cleanup completeness & effect version coherence:
 * When idle (all passive effects flushed):
 * - Unmounted component has ALL effects destroyed (mountedVersion === 0)
 * - Mounted component has insertion, layout, AND passive effects synced to committed version
 */
export function effectCleanupCompleteness(): boolean {
  if (engine.phase !== "idle") {
    return true;
  }
  const comp = engine.tree.current[1];
  if (!comp.mounted) {
    return (
      engine.insertionEffect.mountedVersion === 0 &&
      engine.layoutEffect.mountedVersion === 0 &&
      engine.passiveEffect.mountedVersion === 0
    );
  }
  return (
    engine.insertionEffect.mountedVersion === comp.memoizedValue &&
    engine.layoutEffect.mountedVersion === comp.memoizedValue &&
    engine.passiveEffect.mountedVersion === comp.memoizedValue
  );
}
