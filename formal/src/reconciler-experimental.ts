/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The reconciler of the `client-browser-experimental` build: `client.ts` with microtasks and the priorities of events. */
import {world} from './World.ts';
import {makeReconciler, show, type ComponentClass} from './makeReconciler.ts';
import * as React from '../.source/client-browser-experimental/packages/react/src/ReactClient.js';
import * as Reconciler from '../.source/client-browser-experimental/packages/react-reconciler/src/ReactFiberReconciler.js';
import * as host from '../.source/client-browser-experimental/formal/host/ReactFiberConfigBrowser.js';
import * as Scheduler from '../.source/client-browser-experimental/packages/scheduler/index.js';

export const {createRoot, flushSync, dispatch} = makeReconciler(Reconciler, host, Scheduler);
export const Component = React.Component as unknown as ComponentClass;
export {React, Reconciler, Scheduler, host, show, world};

// The scheduler of this build doesn't yield for a paint, only at the end of its time. The clock
// goes on at each of these, so there are few.
world.requestPaint = () => world.advance(5);
world.yields = 2;
