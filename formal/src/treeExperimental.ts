/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The reconciler of the `tree-experimental` build: `client.ts` with the host of `host/ReactFiberConfigTree.js`. */
import {connect, type HostNode} from './treeClient.ts';
import {world} from './World.ts';
import * as React from '../.source/tree-experimental/packages/react/src/ReactClient.js';
import * as Reconciler from '../.source/tree-experimental/packages/react-reconciler/src/ReactFiberReconciler.js';
import * as Host from '../.source/tree-experimental/formal/host/ReactFiberConfigTree.js';
import * as Scheduler from '../.source/tree-experimental/packages/scheduler/index.js';

world.requestPaint = Scheduler.unstable_requestPaint;

export * from './treeClient.ts';
export {React, world};
export const {createRoot, flushSync, atPriority} = connect(Reconciler, Host);
export const observer = Host.observer as {
  inserted: ((parent: HostNode, child: HostNode) => void) | null;
};
