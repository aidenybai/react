/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

export type ArithmeticOp = 'add' | 'mul' | 'noop';

export type StateSetter<T> = (next: T | ((prev: T) => T)) => void;

export interface HostElement {
  kind: 'element';
  id: number;
  type: string;
  value: number | null;
  hidden: boolean;
  hydrated?: boolean;
  children: HostElement[];
  firstChild?: HostElement | null;
  nextSibling?: HostElement | null;
}

export interface HostContainer {
  kind: 'container';
  children: HostElement[];
  firstChild?: HostElement | null;
}

export interface HeapNode {
  id: number;
  sortIndex: number;
}

export interface SchedulerTaskRef {
  id: number;
  callback: ((didTimeout: boolean) => unknown) | null;
  priorityLevel: number;
  startTime: number;
  expirationTime: number;
  sortIndex: number;
}

export interface LaneRootState {
  pendingLanes: number;
  suspendedLanes: number;
  pingedLanes: number;
  warmLanes: number;
  expiredLanes: number;
  entangledLanes: number;
  indicatorLanes?: number;
  errorRecoveryDisabledLanes: number;
  shellSuspendCounter: number;
  entanglements: number[];
  expirationTimes: number[];
  hiddenUpdates: Array<unknown[] | null>;
  pooledCacheLanes?: number;
  pooledCache?: unknown;
}

export interface ClassUpdate {
  lane: number;
  tag: number;
  payload: unknown;
  callback: (() => void) | null;
  next: ClassUpdate | null;
}

export interface RealFiber {
  tag: number;
  lanes: number;
  childLanes: number;
  child: RealFiber | null;
  sibling: RealFiber | null;
  return: RealFiber | null;
  alternate: RealFiber | null;
  stateNode: HostElement | null;
  memoizedState: unknown;
  updateQueue: {
    baseState: {v: number};
    firstBaseUpdate: unknown;
    lastBaseUpdate: unknown;
    shared: {pending: unknown; lanes: number};
    callbacks: Array<() => void> | null;
  } | null;
}

export interface RealFiberRoot extends LaneRootState {
  current: RealFiber;
}

export interface MountedRoot {
  container: HostContainer;
  root: RealFiberRoot;
}

export interface ExternalStore {
  getValue: () => number;
  subscribe: (cb: () => void) => () => void;
  increment: () => void;
}

export interface SuspendableResource {
  isReady: () => boolean;
  getValue: () => number;
  read: () => number;
  suspendWithNextValue: (nextValue: number) => void;
  resolveAndPing: () => void;
}
