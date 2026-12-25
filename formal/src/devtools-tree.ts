/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The tree view of React DevTools without a page: `openTree` renders the real
 * `TreeContextController` with a store, so its reducer runs with the hooks and
 * effects around it.
 */
import {world} from './World.ts';
import './devtools-globals.ts';
import * as React from '../.source/devtools/packages/react/src/ReactClient.js';
import * as Reconciler from '../.source/devtools/packages/react-reconciler/src/ReactFiberReconciler.js';
import {createHostContainer} from '../.source/devtools/formal/host/ReactFiberConfig.js';
import * as Scheduler from '../.source/devtools/packages/scheduler/index.js';
import {StoreContext} from '../.source/devtools/packages/react-devtools-shared/src/devtools/views/context.js';
import {
  TreeContextController,
  TreeDispatcherContext,
  TreeStateContext,
} from '../.source/devtools/packages/react-devtools-shared/src/devtools/views/Components/TreeContext.js';

world.requestPaint = Scheduler.unstable_requestPaint;

export * from './devtools-store.ts';

export interface Tree {
  readonly getState: () => any;
  readonly dispatch: (action: {readonly type: string; readonly payload?: unknown}) => void;
  readonly errors: Array<unknown>;
}

/** Mounts the controller, and lets a dispatched action finish before it returns. */
export const openTree = (store: any): Tree => {
  const errors: Array<unknown> = [];
  const report = (error: unknown) => {
    errors.push(error);
  };
  const root = (Reconciler.createContainer as any)(
    createHostContainer(),
    1,
    null,
    false,
    null,
    '',
    report,
    report,
    report,
    () => {},
    null,
  );
  let state: any = null;
  let send: any = null;
  const Reader = () => {
    state = React.useContext(TreeStateContext as any);
    send = React.useContext(TreeDispatcherContext as any);
    return null;
  };
  const element = (React.createElement as any)(
    (StoreContext as any).Provider,
    {value: store},
    (React.createElement as any)(TreeContextController, null, (React.createElement as any)(Reader)),
  );
  (Reconciler.updateContainer as any)(element, root, null, null);
  world.settle();
  return {
    getState: () => state,
    dispatch: action => {
      send(action);
      world.settle();
    },
    errors,
  };
};
