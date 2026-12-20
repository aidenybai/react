/**
 * Layer 0 — Canonical Double-Buffered Fiber Tree & Lane Propagation Primitives
 *
 * Single source of truth mirrored from:
 *   packages/react-reconciler/src/ReactFiber.js (createWorkInProgress)
 *   packages/react-reconciler/src/ReactFiberConcurrentUpdates.js (markUpdateLaneFromFiberToRoot)
 *   packages/react-reconciler/src/ReactFiberCompleteWork.js (bubbleProperties)
 *
 * Uses flat index-addressed parent/children links so TLA-ts fingerprints double-buffered
 * trees cleanly without cyclic object graphs.
 */

import { type Flags, NoFlags, StaticMask } from "./flags.ts";
import { type Lane, type Lanes, mergeLanes, NoLanes } from "./lanes.ts";
import { type WorkTag } from "./work-tags.ts";

export interface FiberNode {
  id: number;
  tag: WorkTag;
  parentId: number; // -1 for HostRoot
  childrenIds: number[];
  lanes: Lanes;
  childLanes: Lanes;
  flags: Flags;
  subtreeFlags: Flags;
  memoizedValue: number;
  pendingValue: number;
  mounted: boolean;
}

export interface DoubleBufferedTree {
  current: FiberNode[];
  wip: FiberNode[];
  wipActive: boolean;
  /** Which buffer holds the committed tree (0 or 1) for double-buffer parity tracking. */
  currentBuffer: number;
}

export function createFiber(
  id: number,
  tag: WorkTag,
  parentId: number,
  childrenIds: number[],
  initialValue: number = 0,
): FiberNode {
  return {
    id,
    tag,
    parentId,
    childrenIds: [...childrenIds],
    lanes: NoLanes,
    childLanes: NoLanes,
    flags: NoFlags,
    subtreeFlags: NoFlags,
    memoizedValue: initialValue,
    pendingValue: initialValue,
    mounted: true,
  };
}

export function cloneFiberForWip(current: FiberNode): FiberNode {
  return {
    id: current.id,
    tag: current.tag,
    parentId: current.parentId,
    childrenIds: [...current.childrenIds],
    lanes: current.lanes,
    childLanes: current.childLanes,
    flags: current.flags & StaticMask,
    subtreeFlags: NoFlags,
    memoizedValue: current.memoizedValue,
    pendingValue: current.pendingValue,
    mounted: current.mounted,
  };
}

export function createDoubleBufferedTree(nodes: FiberNode[]): DoubleBufferedTree {
  return {
    current: nodes.map((n) => ({ ...n, childrenIds: [...n.childrenIds] })),
    wip: nodes.map((n) => cloneFiberForWip(n)),
    wipActive: false,
    currentBuffer: 0,
  };
}

/**
 * Mirrors createWorkInProgress (ReactFiber.js): clones current into wip buffer when starting a render.
 */
export function prepareWorkInProgressTree(tree: DoubleBufferedTree): void {
  for (let i = 0; i < tree.current.length; i++) {
    tree.wip[i] = cloneFiberForWip(tree.current[i]);
  }
  tree.wipActive = true;
}

/**
 * Mirrors markUpdateLaneFromFiberToRoot (ReactFiberConcurrentUpdates.js:245–306):
 * Marks `lane` on the target fiber (both current and alternate/wip) and bubbles `lane`
 * into `childLanes` on every ancestor up to the HostRoot (both current and wip).
 */
export function markUpdateLaneFromFiberToRoot(
  tree: DoubleBufferedTree,
  fiberId: number,
  lane: Lane,
): void {
  const cur = tree.current[fiberId];
  cur.lanes = mergeLanes(cur.lanes, lane);
  if (tree.wipActive) {
    tree.wip[fiberId].lanes = mergeLanes(tree.wip[fiberId].lanes, lane);
  }

  let parentId = cur.parentId;
  while (parentId !== -1) {
    const parentCur = tree.current[parentId];
    parentCur.childLanes = mergeLanes(parentCur.childLanes, lane);
    if (tree.wipActive) {
      tree.wip[parentId].childLanes = mergeLanes(tree.wip[parentId].childLanes, lane);
    }
    parentId = parentCur.parentId;
  }
}

/**
 * Mirrors bubbleProperties (ReactFiberCompleteWork.js:822–930):
 * Recomputes `childLanes` and `subtreeFlags` from direct children on `wip[fiberId]`.
 */
export function bubbleProperties(nodes: FiberNode[], fiberId: number): void {
  const node = nodes[fiberId];
  let newChildLanes: Lanes = NoLanes;
  let subtreeFlags: Flags = NoFlags;

  for (let i = 0; i < node.childrenIds.length; i++) {
    const child = nodes[node.childrenIds[i]];
    newChildLanes = mergeLanes(newChildLanes, mergeLanes(child.lanes, child.childLanes));
    subtreeFlags |= child.subtreeFlags;
    subtreeFlags |= child.flags;
  }

  node.childLanes = newChildLanes;
  node.subtreeFlags |= subtreeFlags;
}

/**
 * Mirrors commitRoot swapping root.current = finishedWork.
 * The old current becomes the next alternate buffer cleanly.
 */
export function swapCurrentAndWip(tree: DoubleBufferedTree): void {
  const prevCurrent = tree.current;
  tree.current = tree.wip;
  tree.wip = prevCurrent;
  tree.wipActive = false;
  tree.currentBuffer = 1 - tree.currentBuffer;
}

/**
 * Soundness predicate for childLanes across any fiber array:
 * For every fiber, its childLanes MUST be a superset of every direct child's (lanes | childLanes).
 */
export function checkChildLanesSoundness(nodes: FiberNode[]): boolean {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    for (let j = 0; j < node.childrenIds.length; j++) {
      const child = nodes[node.childrenIds[j]];
      const needed = mergeLanes(child.lanes, child.childLanes);
      if ((node.childLanes & needed) !== needed) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Soundness predicate for subtreeFlags after completeWork/bubbleProperties:
 * Every parent's subtreeFlags covers each child's (flags | subtreeFlags) within mask.
 */
export function checkSubtreeFlagsSoundness(nodes: FiberNode[], mask: Flags): boolean {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    for (let j = 0; j < node.childrenIds.length; j++) {
      const child = nodes[node.childrenIds[j]];
      const needed = (child.flags | child.subtreeFlags) & mask;
      if ((node.subtreeFlags & needed) !== needed) {
        return false;
      }
    }
  }
  return true;
}
