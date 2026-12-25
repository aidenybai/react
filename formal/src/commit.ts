/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** Roots of the reconciler on `host/CommitHost.js`, for each build of it. */
import {world} from './World.ts';

export {world};

export interface HostNode {
  readonly kind: 'element' | 'text' | 'container' | 'suspense' | 'activity' | 'clone';
  readonly type?: string;
  readonly value?: any;
  readonly text: string | null;
  readonly hidden: boolean;
  readonly parent: HostNode | null;
  readonly children: Array<HostNode>;
  readonly transitionName?: string;
  readonly transitionClass?: string | null;
  readonly canceled?: boolean;
  readonly clone?: HostNode;
  /** Whether the server made it. */
  readonly server?: boolean;
  /** How often React hydrated it. */
  readonly hydrated?: number;
  state?: 'done' | 'pending' | 'fallback';
  retry?: () => void;
}

export interface Report {
  readonly kind: 'uncaught' | 'caught' | 'recoverable';
  readonly error: unknown;
}

export interface Root {
  readonly container: HostNode;
  /** React's `FiberRoot`. */
  readonly fiberRoot: any;
  readonly errors: Array<Report>;
  readonly render: (element: unknown) => void;
}

export interface Build {
  readonly React: any;
  readonly Reconciler: any;
  readonly Scheduler: any;
  /** The exports of `host/CommitHost.js`. */
  readonly Host: any;
}

export const createRenderer = ({React, Reconciler, Scheduler, Host}: Build) => {
  world.requestPaint = Scheduler.unstable_requestPaint;

  const makeRoot = (
    container: HostNode,
    create: (report: (kind: Report['kind']) => (error: unknown) => void) => any,
  ): Root => {
    const errors: Array<Report> = [];
    const fiberRoot = create(kind => error => {
      errors.push({kind, error});
    });
    return {
      container,
      fiberRoot,
      errors,
      render: element => {
        Reconciler.updateContainer(element, fiberRoot, null, null);
      },
    };
  };

  return {
    React,
    Reconciler,
    Scheduler,
    Host,
    createRoot: (isStrictMode: boolean = false): Root => {
      const container = Host.createHostContainer() as HostNode;
      return makeRoot(container, report =>
        Reconciler.createContainer(
          container,
          1,
          null,
          isStrictMode,
          null,
          '',
          report('uncaught'),
          report('caught'),
          report('recoverable'),
          () => {},
          null,
        ),
      );
    },
    /** What `hydrateRoot` of a renderer does, in a container that holds `nodes`. */
    hydrateRoot: (nodes: ReadonlyArray<HostNode>, element: unknown): Root => {
      const container = Host.createServerNode('container', {}, nodes) as HostNode;
      return makeRoot(container, report =>
        Reconciler.createHydrationContainer(
          element,
          null,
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
          null,
        ),
      );
    },
    flushSync: <A>(run: () => A): A => Reconciler.flushSyncFromReconciler(run),
  };
};

/** The host tree as text, such as `<p 1>[a]</p>`. A hidden node starts with `-`. */
export const show = (node: HostNode): string => {
  const hidden = node.hidden ? '-' : '';
  if (node.kind === 'text') return `${hidden}[${node.text}]`;
  const children = node.children.map(show).join('');
  if (node.kind === 'container') return children;
  const value = node.value === null || node.value === undefined ? '' : ` ${node.value}`;
  const name = node.type ?? node.kind;
  return `${hidden}<${name}${value}>${node.text ?? ''}${children}</${name}>`;
};
