/**
 * Layer 0 — Canonical React Fiber Flags, Commit Masks, and Hook Effect Tags
 *
 * Single source of truth mirrored from:
 *   packages/react-reconciler/src/ReactFiberFlags.js
 *   packages/react-reconciler/src/ReactHookEffectTags.js
 */

export type Flags = number;

export const NoFlags: Flags = 0b0000000000000000000000000000000;
export const PerformedWork: Flags = 0b0000000000000000000000000000001;
export const Placement: Flags = 0b0000000000000000000000000000010;
export const Update: Flags = 0b0000000000000000000000000000100;
export const Cloned: Flags = 0b0000000000000000000000000001000;
export const ChildDeletion: Flags = 0b0000000000000000000000000010000;
export const ContentReset: Flags = 0b0000000000000000000000000100000;
export const Callback: Flags = 0b0000000000000000000000001000000;
export const DidCapture: Flags = 0b0000000000000000000000010000000;
export const ForceClientRender: Flags = 0b0000000000000000000000100000000;
export const Ref: Flags = 0b0000000000000000000001000000000;
export const Snapshot: Flags = 0b0000000000000000000010000000000;
export const Passive: Flags = 0b0000000000000000000100000000000;
export const Hydrating: Flags = 0b0000000000000000001000000000000;
export const Visibility: Flags = 0b0000000000000000010000000000000;
export const StoreConsistency: Flags = 0b0000000000000000100000000000000;

// Reused mutually-exclusive bits (ReactFiberFlags.js:42–48)
export const Hydrate: Flags = Callback;
export const ScheduleRetry: Flags = StoreConsistency;
export const ShouldSuspendCommit: Flags = Visibility;
export const DidDefer: Flags = ContentReset;
export const FormReset: Flags = Snapshot;

export const HostEffectMask: Flags = 0b0000000000000000111111111111111;

export const Incomplete: Flags = 0b0000000000000001000000000000000;
export const ShouldCapture: Flags = 0b0000000000000010000000000000000;
export const ForceUpdateForLegacySuspense: Flags = 0b0000000000000100000000000000000;
export const DidPropagateContext: Flags = 0b0000000000001000000000000000000;
export const NeedsPropagation: Flags = 0b0000000000010000000000000000000;

export const Forked: Flags = 0b0000000000100000000000000000000;
export const SnapshotStatic: Flags = 0b0000000001000000000000000000000;
export const LayoutStatic: Flags = 0b0000000010000000000000000000000;
export const RefStatic: Flags = LayoutStatic;
export const PassiveStatic: Flags = 0b0000000100000000000000000000000;
export const MaySuspendCommit: Flags = 0b0000001000000000000000000000000;
export const ViewTransitionStatic: Flags = 0b0000010000000000000000000000000;
export const PortalStatic: Flags = 0b0000100000000000000000000000000;

// Commit phase masks (ReactFiberFlags.js:95–127)
export const BeforeMutationMask: Flags = Snapshot;
export const MutationMask: Flags =
  Placement |
  Update |
  ChildDeletion |
  ContentReset |
  Ref |
  Hydrating |
  Visibility |
  FormReset;
export const LayoutMask: Flags = Update | Callback | Ref | Visibility;
export const PassiveMask: Flags = Passive | Visibility | ChildDeletion;
export const StaticMask: Flags =
  LayoutStatic |
  PassiveStatic |
  RefStatic |
  MaySuspendCommit |
  ViewTransitionStatic |
  PortalStatic |
  Forked;

// Hook effect tags (ReactHookEffectTags.js:12–20)
export type HookFlags = number;
export const HookNoFlags: HookFlags = 0b0000;
export const HookHasEffect: HookFlags = 0b0001;
export const HookInsertion: HookFlags = 0b0010;
export const HookLayout: HookFlags = 0b0100;
export const HookPassive: HookFlags = 0b1000;

export function hasFlags(flags: Flags, mask: Flags): boolean {
  return (flags & mask) !== NoFlags;
}

export function addFlags(flags: Flags, added: Flags): Flags {
  return flags | added;
}

export function removeFlags(flags: Flags, removed: Flags): Flags {
  return flags & ~removed;
}

export function subtreeHasEffects(flags: Flags, subtreeFlags: Flags, mask: Flags): boolean {
  return ((flags | subtreeFlags) & mask) !== NoFlags;
}
