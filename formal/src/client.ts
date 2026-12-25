/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The reconciler of the `client` build, on the event loop of `World.ts` and a host of plain objects. */
import {world} from './World.ts';
import * as React from '../.source/client/packages/react/src/ReactClient.js';
import * as Reconciler from '../.source/client/packages/react-reconciler/src/ReactFiberReconciler.js';
import {createHostContainer} from '../.source/client/formal/host/ReactFiberConfig.js';
import * as Scheduler from '../.source/client/packages/scheduler/index.js';

world.requestPaint = Scheduler.unstable_requestPaint;

export {React, Reconciler, Scheduler, world};

export interface HostNode {
  readonly kind: 'element' | 'text' | 'container' | 'suspense' | 'activity';
  readonly type?: string;
  readonly value?: any;
  readonly text?: string;
  readonly hidden?: boolean;
  readonly children: Array<HostNode>;
}

export interface Root {
  readonly container: HostNode;
  /** React's `FiberRoot`, for properties of its lanes. */
  readonly fiberRoot: any;
  /** What `onUncaughtError`, `onCaughtError` and `onRecoverableError` got. */
  readonly errors: Array<{
    readonly kind: 'uncaught' | 'caught' | 'recoverable';
    readonly error: unknown;
  }>;
  readonly render: (element: unknown) => void;
}

/** What `createRoot` of a renderer does. */
export const createRoot = (): Root => {
  const container = createHostContainer() as unknown as HostNode;
  const errors: Array<Root['errors'][number]> = [];
  const report = (kind: Root['errors'][number]['kind']) => (error: unknown) => {
    errors.push({kind, error});
  };
  const fiberRoot = (Reconciler.createContainer as any)(
    container,
    1,
    null,
    false,
    null,
    '',
    report('uncaught'),
    report('caught'),
    report('recoverable'),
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

/** The host tree as text, such as `<p 1>[a]</p>`. A hidden node starts with `-`. */
export const show = (node: HostNode): string => {
  const hidden = node.hidden === true ? '-' : '';
  if (node.kind === 'text') return `${hidden}[${node.text}]`;
  const children = node.children.map(show).join('');
  if (node.kind === 'container') return children;
  const value = node.value === null || node.value === undefined ? '' : ` ${node.value}`;
  return `${hidden}<${node.type ?? node.kind}${value}>${children}</${node.type ?? node.kind}>`;
};
