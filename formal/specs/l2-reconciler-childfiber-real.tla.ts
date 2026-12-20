/**
 * Layer 2 Real-React Spec — Direct Formalization of `packages/react-reconciler/src/ReactChildFiber.js`,
 * `ReactFiberWorkLoop.js`, `ReactFiberCompleteWork.js` (`bubbleProperties`), and `ReactFiberConcurrentUpdates.js`
 *
 * Executes React's ACTUAL keyed child reconciliation & concurrent time-sliced work loop:
 *   - Keyed list reconciliation: [1, 2, 3] <-> [3, 1, 2] (reorder) <-> [2, 4] (delete + insert)
 *   - Verifies keyed DOM node identity preservation for key=2 across reorder/insert/delete
 *   - Interleaves concurrent transition renders (`unstable_flushNumberOfYields(1)`) with
 *     urgent `flushSyncFromReconciler` preemption & restart
 *   - Verifies double-buffer isolation, real `childLanes` / `return` / `alternate` symmetry,
 *     and 1:1 Host DOM <-> committed Fiber tree consistency
 */

import {
  checkRealFiberTreeInvariants,
  checkRealHostTreeMatchesFiberTree,
  checkRealRootLaneInvariants,
} from "../lib/fiber-invariants.ts";
import {
  createFormalRoot,
  flushSyncFromReconciler,
  flushSyncWork,
  NoLanes,
  React,
  unstable_clearLog,
  unstable_flushAllWithoutAsserting,
  unstable_flushNumberOfYields,
  unstable_yieldValue,
  updateContainerSync,
} from "../lib/reconciler-harness.ts";

let setListFn: any = null;
let setUrgentBadgeFn: any = null;
let expectedKeys: number[] = [1, 2, 3];
let expectedBadge: number = 0;
let listOps: number = 0;
let yieldedMidRender: boolean = false;

function Item(props: { k: number }): any {
  unstable_yieldValue("Item");
  return React.createElement("li", { value: props.k });
}

function ListApp(): any {
  const [keys, setKeys] = React.useState([1, 2, 3]);
  const [badge, setBadge] = React.useState(0);
  setListFn = setKeys;
  setUrgentBadgeFn = setBadge;
  const items = [];
  for (let i = 0; i < keys.length; i++) {
    items.push(React.createElement(Item, { key: String(keys[i]), k: keys[i] }));
  }
  return React.createElement(
    "ul",
    { value: badge },
    ...items,
  );
}

const formal = createFormalRoot();
let container: any = formal.container;
let root: any = formal.root;

updateContainerSync(React.createElement(ListApp, null), root, null, null);
flushSyncWork();
unstable_clearLog();

// Record the initial host DOM instance id of key=2 so we verify real Fiber reuse (no remount!)
const initialKey2HostId: number = container.children[0].children[1].id;

export function transitionReorderList(): void {
  if (listOps >= 2 || setListFn === null) {
    return;
  }
  listOps += 1;
  expectedKeys = [3, 1, 2];
  React.startTransition(() => {
    setListFn([3, 1, 2]);
  });
}

export function transitionInsertDeleteList(): void {
  if (listOps >= 2 || setListFn === null) {
    return;
  }
  listOps += 1;
  expectedKeys = [2, 4];
  React.startTransition(() => {
    setListFn([2, 4]);
  });
}

export function syncPreemptBadge(): void {
  if (expectedBadge >= 1 || setUrgentBadgeFn === null) {
    return;
  }
  expectedBadge += 1;
  flushSyncFromReconciler(() => {
    setUrgentBadgeFn((b: number) => b + 1);
  });
  unstable_clearLog();
}

export function yieldMidConcurrentRender(): void {
  if (root.pendingLanes === NoLanes || yieldedMidRender) {
    return;
  }
  yieldedMidRender = true;
  unstable_flushNumberOfYields(1);
  unstable_clearLog();
}

export function flushAllWork(): void {
  if (root.pendingLanes === NoLanes) {
    return;
  }
  yieldedMidRender = false;
  unstable_flushAllWithoutAsserting();
  unstable_clearLog();
}

// --- Invariants Directly Checked Against Real ReactChildFiber & WorkLoop ---

export function keyedDomMatchesExpectedWhenIdle(): boolean {
  if (root.pendingLanes !== NoLanes) {
    return true;
  }
  const ul = container.children[0];
  if (ul.value !== expectedBadge) {
    return false;
  }
  if (ul.children.length !== expectedKeys.length) {
    return false;
  }
  for (let i = 0; i < expectedKeys.length; i++) {
    if (ul.children[i].value !== expectedKeys[i]) {
      return false;
    }
  }
  return true;
}

/**
 * Key=2 is present in EVERY list configuration ([1,2,3], [3,1,2], [2,4]):
 * React's real ReactChildFiber keyed map MUST reuse key=2's exact Host DOM instance (same id)
 * rather than unmounting & recreating it!
 */
export function key2HostInstanceReusedWithoutRemount(): boolean {
  const ul = container.children[0];
  for (let i = 0; i < ul.children.length; i++) {
    if (ul.children[i].value === 2) {
      return ul.children[i].id === initialKey2HostId;
    }
  }
  return false;
}

/**
 * Double-buffer isolation: host DOM NEVER shows a partially reconciled list length.
 */
export function doubleBufferHostListAtomic(): boolean {
  const ul = container.children[0];
  const len = ul.children.length;
  return len === 2 || len === 3;
}

export function realFiberTreeAndHostConsistent(): boolean {
  return (
    checkRealRootLaneInvariants(root) &&
    checkRealFiberTreeInvariants(root.current, root) &&
    checkRealHostTreeMatchesFiberTree(container, root)
  );
}
