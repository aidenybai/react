/**
 * Layer 2 Real-React Spec — Direct Formalization of `packages/react-reconciler/src/ReactChildFiber.js`,
 * `ReactFiberWorkLoop.js`, and `ReactFiberCompleteWork.js` (`bubbleProperties`)
 *
 * Exercises React's actual keyed child reconciliation, Fiber/DOM instance reuse,
 * concurrent time-sliced yields, and urgent synchronous preemption.
 */

import { checkRealReconcilerSoundness } from "../lib/fiber-invariants.ts";
import {
  flushAllAndClear,
  mountFormalApp,
  NoLanes,
  React,
  runSyncUpdate,
  yieldOnceAndClear,
  yieldRenderMarker,
} from "../lib/reconciler-harness.ts";
import type { HostContainer, RealFiberRoot, StateSetter } from "../lib/types.ts";

const INITIAL_KEYS = [1, 2, 3];
const REORDERED_KEYS = [3, 1, 2];
const INSERT_DELETE_KEYS = [2, 4];
const PERSISTENT_KEY = 2;
const MAX_LIST_OPS = 2;

let setListFn: StateSetter<number[]> | null = null;
let setBadgeFn: StateSetter<number> | null = null;
let expectedKeys: number[] = INITIAL_KEYS;
let expectedBadge: number = 0;
let listOps: number = 0;
let yieldedMidRender: boolean = false;

function Item(props: { k: number }): unknown {
  yieldRenderMarker("Item");
  return React.createElement("li", { value: props.k });
}

function ListApp(): unknown {
  const [keys, setKeys] = React.useState(INITIAL_KEYS);
  const [badge, setBadge] = React.useState(0);
  setListFn = setKeys;
  setBadgeFn = setBadge;
  const items = keys.map((k: number) => React.createElement(Item, { key: String(k), k }));
  return React.createElement("ul", { value: badge }, ...items);
}

const mounted = mountFormalApp(React.createElement(ListApp, null));
let container: HostContainer = mounted.container;
let root: RealFiberRoot = mounted.root;

const initialKey2HostId: number = container.children[0].children[1].id;

function scheduleListTransition(nextKeys: number[]): void {
  if (listOps >= MAX_LIST_OPS || setListFn === null) {
    return;
  }
  const setList = setListFn;
  listOps += 1;
  expectedKeys = nextKeys;
  React.startTransition(() => {
    setList(nextKeys);
  });
}

export function transitionReorderList(): void {
  scheduleListTransition(REORDERED_KEYS);
}

export function transitionInsertDeleteList(): void {
  scheduleListTransition(INSERT_DELETE_KEYS);
}

export function syncPreemptBadge(): void {
  if (expectedBadge >= 1 || setBadgeFn === null) {
    return;
  }
  const setBadge = setBadgeFn;
  expectedBadge += 1;
  runSyncUpdate(() => {
    setBadge((b) => b + 1);
  });
}

export function yieldMidConcurrentRender(): void {
  if (root.pendingLanes === NoLanes || yieldedMidRender) {
    return;
  }
  yieldedMidRender = true;
  yieldOnceAndClear();
}

export function flushAllWork(): void {
  if (root.pendingLanes === NoLanes) {
    return;
  }
  yieldedMidRender = false;
  flushAllAndClear();
}

// --- Invariants ---

export function keyedDomMatchesExpectedWhenIdle(): boolean {
  if (root.pendingLanes !== NoLanes) {
    return true;
  }
  const ul = container.children[0];
  if (ul.value !== expectedBadge || ul.children.length !== expectedKeys.length) {
    return false;
  }
  for (let i = 0; i < expectedKeys.length; i++) {
    if (ul.children[i].value !== expectedKeys[i]) {
      return false;
    }
  }
  return true;
}

export function key2HostInstanceReusedWithoutRemount(): boolean {
  const ul = container.children[0];
  for (let i = 0; i < ul.children.length; i++) {
    if (ul.children[i].value === PERSISTENT_KEY) {
      return ul.children[i].id === initialKey2HostId;
    }
  }
  return false;
}

export function doubleBufferHostListAtomic(): boolean {
  const len = container.children[0].children.length;
  return len === INSERT_DELETE_KEYS.length || len === INITIAL_KEYS.length;
}

export function realFiberTreeAndHostConsistent(): boolean {
  return checkRealReconcilerSoundness(container, root);
}
