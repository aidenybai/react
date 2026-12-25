/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The renderer of `commit.ts` for the `commit-dev` build. */
import './commit-console.ts';
import {createRenderer, world} from './commit.ts';
import * as HostSource from '../.source/commit-dev/formal/host/CommitHost.js';
import * as React from '../.source/commit-dev/packages/react/src/ReactClient.js';
import * as Reconciler from '../.source/commit-dev/packages/react-reconciler/src/ReactFiberReconciler.js';
import * as Scheduler from '../.source/commit-dev/packages/scheduler/index.js';

/** The host, which is plain JavaScript. */
export const Host: any = HostSource;
const renderer = createRenderer({React, Reconciler, Scheduler, Host});

export {show, type HostNode, type Root} from './commit.ts';
export {React, Reconciler, world};
export const {createRoot, hydrateRoot, flushSync} = renderer;
