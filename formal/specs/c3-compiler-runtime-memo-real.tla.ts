/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {c as useMemoCache} from '../.react-esm/compiler/packages/react-compiler-runtime/src/index.js';
import {checkRealReconcilerSoundness} from '../lib/fiber-invariants.ts';
import {
  flushAllAndClear,
  mountFormalApp,
  NoLanes,
  React,
  runSyncUpdate,
} from '../lib/reconciler-harness.ts';
import type {HostContainer, RealFiberRoot, StateSetter} from '../lib/types.ts';

const MAX_UPDATES = 3;

let setAFn: StateSetter<number> | null = null;
let setBFn: StateSetter<number> | null = null;
let expectedA: number = 1;
let expectedB: number = 0;
let updateCount: number = 0;

let compiledComputeCount: number = 0;
let lastObservedA: number = 1;
let lastCachedBox: {derived: number} | null = null;
let cacheHitPreservedRef: boolean = true;

function CompiledView(props: {a: number; b: number}): unknown {
  const $ = useMemoCache(5);
  let box: {derived: number};
  if ($[0] !== props.a) {
    compiledComputeCount += 1;
    box = {derived: props.a * 3 + 1};
    $[0] = props.a;
    $[1] = box;
  } else {
    box = $[1] as {derived: number};
  }
  if (props.a === lastObservedA && lastCachedBox !== null && box !== lastCachedBox) {
    cacheHitPreservedRef = false;
  }
  lastObservedA = props.a;
  lastCachedBox = box;

  let el: unknown;
  if ($[2] !== box || $[3] !== props.b) {
    el = React.createElement('div', {value: box.derived + props.b});
    $[2] = box;
    $[3] = props.b;
    $[4] = el;
  } else {
    el = $[4];
  }
  return el;
}

function UncompiledView(props: {a: number; b: number}): unknown {
  const derived = props.a * 3 + 1;
  return React.createElement('span', {value: derived + props.b});
}

function RuntimeMemoApp(): unknown {
  const [a, setA] = React.useState(1);
  const [b, setB] = React.useState(0);
  setAFn = setA;
  setBFn = setB;
  return React.createElement(
    React.Fragment,
    null,
    React.createElement(CompiledView, {a, b}),
    React.createElement(UncompiledView, {a, b}),
  );
}

const mounted = mountFormalApp(React.createElement(RuntimeMemoApp, null), true);
let container: HostContainer = mounted.container;
let root: RealFiberRoot = mounted.root;

export function updateDependencyASync(): void {
  if (updateCount >= MAX_UPDATES || setAFn === null) {
    return;
  }
  const setA = setAFn;
  updateCount += 1;
  expectedA += 1;
  runSyncUpdate(() => setA(expectedA), true);
}

export function updateUnrelatedBSync(): void {
  if (updateCount >= MAX_UPDATES || setBFn === null) {
    return;
  }
  const setB = setBFn;
  updateCount += 1;
  expectedB += 1;
  runSyncUpdate(() => setB(expectedB), true);
}

export function updateUnrelatedBTransition(): void {
  if (updateCount >= MAX_UPDATES || setBFn === null) {
    return;
  }
  const setB = setBFn;
  updateCount += 1;
  expectedB += 1;
  React.startTransition(() => {
    setB(expectedB);
  });
}

export function flushTransition(): void {
  if (root.pendingLanes !== NoLanes) {
    flushAllAndClear();
  }
}

export function compiledMatchesUncompiledSemantics(): boolean {
  const compiledNode = container.children[0];
  const uncompiledNode = container.children[1];
  return compiledNode.value === uncompiledNode.value;
}

export function memoCachePreservesIdentityAndAvoidsRedundantWork(): boolean {
  if (root.pendingLanes !== NoLanes) {
    return cacheHitPreservedRef;
  }
  // Initial render (a=1) + one recomputation per increment of a; updates to b never recompute box.
  return cacheHitPreservedRef && compiledComputeCount === expectedA;
}

export function reconcilerAndHostTreeSound(): boolean {
  return checkRealReconcilerSoundness(container, root);
}
