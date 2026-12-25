/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** React and the reconciler of the `devtools` build, without DevTools. */
import {world} from './World.ts';
import './devtools-globals.ts';
import * as React from '../.source/devtools/packages/react/src/ReactClient.js';
import * as Reconciler from '../.source/devtools/packages/react-reconciler/src/ReactFiberReconciler.js';
import {createHostContainer} from '../.source/devtools/formal/host/ReactFiberConfig.js';
import * as Scheduler from '../.source/devtools/packages/scheduler/index.js';

world.requestPaint = Scheduler.unstable_requestPaint;

export {React, Reconciler, world};

export interface Root {
  readonly container: any;
  readonly fiberRoot: any;
  readonly errors: Array<unknown>;
  readonly render: (element: unknown) => void;
}

/** What `createRoot` of a renderer does. */
export const createRoot = (): Root => {
  const container = createHostContainer();
  const errors: Array<unknown> = [];
  const report = (error: unknown) => {
    errors.push(error);
  };
  const fiberRoot = (Reconciler.createContainer as any)(
    container,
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
  return {
    container,
    fiberRoot,
    errors,
    render: element => {
      (Reconciler.updateContainer as any)(element, fiberRoot, null, null);
    },
  };
};

export const flushSync = <A>(run: () => A): A => (Reconciler.flushSyncFromReconciler as any)(run);

/** Renders `children` with these values of contexts around them. */
export const provide = (
  values: ReadonlyArray<readonly [context: unknown, value: unknown]>,
  children: unknown,
): unknown =>
  values.reduceRight(
    (inner, [{Provider}, value]: any) => (React.createElement as any)(Provider, {value}, inner),
    children,
  );
