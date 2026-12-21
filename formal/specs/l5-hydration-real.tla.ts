/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {checkRealReconcilerSoundness} from '../lib/fiber-invariants.ts';
import {
  createHydrationFixture,
  flushAllAndClear,
  NoLanes,
  React,
  runSyncUpdate,
  yieldOnceAndClear,
} from '../lib/reconciler-harness.ts';
import type {
  HostContainer,
  HostElement,
  RealFiberRoot,
  StateSetter,
} from '../lib/types.ts';

const CLEAN_SERVER_ID = 100;
const MISMATCH_SERVER_ID = 200;
const CLEAN_INITIAL_VALUE = 1;
const MISMATCH_CLIENT_VALUE = 7;

let setCleanValFn: StateSetter<number> | null = null;

function CleanHydrateApp(): unknown {
  const [value, setValue] = React.useState(CLEAN_INITIAL_VALUE);
  setCleanValFn = setValue;
  return React.createElement('div', {value});
}

function MismatchHydrateApp(): unknown {
  return React.createElement('div', {value: MISMATCH_CLIENT_VALUE});
}

const cleanFixture = createHydrationFixture(
  CLEAN_SERVER_ID,
  'div',
  CLEAN_INITIAL_VALUE,
  React.createElement(CleanHydrateApp, null),
);
const mismatchFixture = createHydrationFixture(
  MISMATCH_SERVER_ID,
  'span',
  99,
  React.createElement(MismatchHydrateApp, null),
);

const serverCleanNode: HostElement = cleanFixture.serverNode;
const serverMismatchNode: HostElement = mismatchFixture.serverNode;
let cleanContainer: HostContainer = cleanFixture.container;
let cleanRoot: RealFiberRoot = cleanFixture.root;
let mismatchContainer: HostContainer = mismatchFixture.container;
let mismatchRoot: RealFiberRoot = mismatchFixture.root;

let cleanHydrated: boolean = false;
let mismatchHydrated: boolean = false;
let cleanExpectedVal: number = CLEAN_INITIAL_VALUE;

function syncHydrationFlags(): void {
  if (cleanRoot.pendingLanes === NoLanes) {
    cleanHydrated = true;
  }
  if (mismatchRoot.pendingLanes === NoLanes) {
    mismatchHydrated = true;
  }
}

export function stepYieldHydration(): void {
  if (cleanHydrated && mismatchHydrated) {
    return;
  }
  yieldOnceAndClear();
  syncHydrationFlags();
}

export function flushHydration(): void {
  if (cleanHydrated && mismatchHydrated) {
    return;
  }
  flushAllAndClear();
  syncHydrationFlags();
}

export function updateCleanAfterHydration(): void {
  if (!cleanHydrated || cleanExpectedVal >= 2 || setCleanValFn === null) {
    return;
  }
  const setCleanVal = setCleanValFn;
  cleanExpectedVal += 1;
  runSyncUpdate(() => setCleanVal(cleanExpectedVal), true);
}

export function cleanHydrationReusesServerInstance(): boolean {
  if (!cleanHydrated) {
    return (
      cleanContainer.children.length === 1 &&
      cleanContainer.children[0].id === CLEAN_SERVER_ID
    );
  }
  return (
    cleanContainer.children.length === 1 &&
    cleanContainer.children[0] === serverCleanNode &&
    serverCleanNode.hydrated === true &&
    serverCleanNode.value === cleanExpectedVal
  );
}

export function mismatchRecoversToClientTree(): boolean {
  if (!mismatchHydrated) {
    return true;
  }
  return (
    mismatchContainer.children.length === 1 &&
    mismatchContainer.children[0].type === 'div' &&
    mismatchContainer.children[0].value === MISMATCH_CLIENT_VALUE &&
    mismatchContainer.children[0] !== serverMismatchNode
  );
}

export function realHydrationFiberTreesSound(): boolean {
  return (
    checkRealReconcilerSoundness(cleanContainer, cleanRoot, cleanHydrated) &&
    checkRealReconcilerSoundness(
      mismatchContainer,
      mismatchRoot,
      mismatchHydrated,
    )
  );
}
