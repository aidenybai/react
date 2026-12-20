/**
 * Unbounded TLAPM Proof — childLanes Propagation (`markUpdateLaneFromFiberToRoot`),
 * `bubbleProperties` & Bailout Soundness
 *
 * Verified via `prove(await compile(...))` (unbounded inductive invariance `Spec => []Inv`).
 * Models a 3-level React fiber chain: HostRoot -> Parent -> Leaf across Sync & Transition lanes.
 * Proves for ALL unbounded update counts and arbitrary render/bailout interleavings:
 *   - Parent.childLanes ALWAYS covers Leaf.lanes
 *   - Root.childLanes ALWAYS covers Parent.lanes and Leaf.lanes
 *   - Root.pendingLanes ALWAYS covers all work in the tree
 *   - Bailout soundness: if Root or Parent bails out because childLanes === 0,
 *     NO descendant fiber has pending work on that lane!
 */

let rootPendingSync: number = 0;
let rootPendingTrans: number = 0;

let rootChildSync: number = 0;
let rootChildTrans: number = 0;

let parentSync: number = 0;
let parentTrans: number = 0;
let parentChildSync: number = 0;
let parentChildTrans: number = 0;

let leafSync: number = 0;
let leafTrans: number = 0;

export function markParentSync(): void {
  parentSync = parentSync + 1;
  rootChildSync = rootChildSync + 1;
  rootPendingSync = rootPendingSync + 1;
}

export function markParentTrans(): void {
  parentTrans = parentTrans + 1;
  rootChildTrans = rootChildTrans + 1;
  rootPendingTrans = rootPendingTrans + 1;
}

export function markLeafSync(): void {
  leafSync = leafSync + 1;
  parentChildSync = parentChildSync + 1;
  rootChildSync = rootChildSync + 1;
  rootPendingSync = rootPendingSync + 1;
}

export function markLeafTrans(): void {
  leafTrans = leafTrans + 1;
  parentChildTrans = parentChildTrans + 1;
  rootChildTrans = rootChildTrans + 1;
  rootPendingTrans = rootPendingTrans + 1;
}

export function renderAndBubbleSync(): void {
  if (rootPendingSync > 0) {
    if (rootChildSync > 0) {
      if (parentChildSync > 0) {
        leafSync = 0;
        parentChildSync = leafSync;
      }
      parentSync = 0;
      rootChildSync = parentSync + parentChildSync;
    }
    rootPendingSync = rootChildSync;
  }
}

export function renderAndBubbleTrans(): void {
  if (rootPendingTrans > 0) {
    if (rootChildTrans > 0) {
      if (parentChildTrans > 0) {
        leafTrans = 0;
        parentChildTrans = leafTrans;
      }
      parentTrans = 0;
      rootChildTrans = parentTrans + parentChildTrans;
    }
    rootPendingTrans = rootChildTrans;
  }
}

// --- Unbounded Inductive Invariants ---

export function nonNegativeLanes(): boolean {
  return (
    rootPendingSync >= 0 &&
    rootPendingTrans >= 0 &&
    rootChildSync >= 0 &&
    rootChildTrans >= 0 &&
    parentSync >= 0 &&
    parentTrans >= 0 &&
    parentChildSync >= 0 &&
    parentChildTrans >= 0 &&
    leafSync >= 0 &&
    leafTrans >= 0
  );
}

export function childLanesExactBubbleSoundness(): boolean {
  return (
    parentChildSync === leafSync &&
    parentChildTrans === leafTrans &&
    rootChildSync === parentSync + parentChildSync &&
    rootChildTrans === parentTrans + parentChildTrans &&
    rootPendingSync === rootChildSync &&
    rootPendingTrans === rootChildTrans
  );
}

export function rootSyncBailoutSound(): boolean {
  if (rootChildSync === 0) {
    return parentSync === 0 && leafSync === 0;
  }
  return true;
}

export function rootTransBailoutSound(): boolean {
  if (rootChildTrans === 0) {
    return parentTrans === 0 && leafTrans === 0;
  }
  return true;
}

export function parentBailoutSound(): boolean {
  if (parentChildSync === 0 && parentChildTrans === 0) {
    return leafSync === 0 && leafTrans === 0;
  }
  return true;
}
