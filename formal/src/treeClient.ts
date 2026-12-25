/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** What the models of `specs/tree` share, whichever build of the reconciler they check. */
import {world} from './World.ts';

export interface HostNode {
  readonly kind: 'element' | 'text' | 'container';
  readonly type: string;
  readonly value: any;
  readonly text: string | null;
  readonly namespace: string;
  readonly hidden: boolean;
  readonly children: ReadonlyArray<HostNode>;
}

export interface Reported {
  readonly kind: 'uncaught' | 'caught' | 'recoverable';
  readonly error: unknown;
}

export interface Root {
  readonly container: HostNode;
  /** React's `FiberRoot`. */
  readonly fiberRoot: any;
  /** What `onUncaughtError`, `onCaughtError` and `onRecoverableError` got. */
  readonly errors: Array<Reported>;
  readonly render: (element: unknown) => void;
}

/** `createRoot` and `flushSync` of a renderer, for one build of the reconciler and its host. */
export const connect = (Reconciler: any, Host: any) => ({
  createRoot: (): Root => {
    const container: HostNode = Host.createHostContainer();
    const errors: Array<Reported> = [];
    const report = (kind: Reported['kind']) => (error: unknown) => {
      errors.push({kind, error});
    };
    const fiberRoot = Reconciler.createContainer(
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
        Reconciler.updateContainer(element, fiberRoot, null, null);
      },
    };
  },
  flushSync: <A>(run: () => A): A => Reconciler.flushSyncFromReconciler(run),
  /** Runs `run` as an event of a priority, such as `IDLE`. */
  atPriority: (priority: number, run: () => void): void => {
    const previous = Host.getCurrentUpdatePriority();
    Host.setCurrentUpdatePriority(priority);
    try {
      run();
    } finally {
      Host.setCurrentUpdatePriority(previous);
    }
  },
});

/** `DiscreteEventPriority` of `ReactEventPriorities.js`, such as that of a click. */
export const SYNC = 0b0000000000000000000000000000010;
/** `IdleEventPriority` of `ReactEventPriorities.js`. */
export const IDLE = 0b0010000000000000000000000000000;

/**
 * Data that a component reads with `use`. It settles when the model says so,
 * and carries `status` as the docs of `use` ask of a library.
 */
export class Data<A> {
  status: 'pending' | 'fulfilled' | 'rejected' = 'pending';
  value: A | undefined = undefined;
  reason: unknown = undefined;
  listeners: Array<{done: (value: A) => void; failed: (error: unknown) => void}> = [];

  then(done: (value: A) => void, failed: (error: unknown) => void): void {
    if (this.status === 'fulfilled') done(this.value as A);
    else if (this.status === 'rejected') failed(this.reason);
    else this.listeners.push({done, failed});
  }

  resolve(value: A): void {
    if (this.status !== 'pending') return;
    this.status = 'fulfilled';
    this.value = value;
    const listeners = this.listeners;
    this.listeners = [];
    world.event(() => {
      for (const listener of listeners) listener.done(value);
    });
  }

  reject(reason: unknown): void {
    if (this.status !== 'pending') return;
    this.status = 'rejected';
    this.reason = reason;
    const listeners = this.listeners;
    this.listeners = [];
    world.event(() => {
      for (const listener of listeners) listener.failed(reason);
    });
  }
}

/** The host tree as text, such as `<p 1>[a]</p>`. A hidden node starts with `-`. */
export const show = (node: HostNode): string => {
  const hidden = node.hidden ? '-' : '';
  if (node.kind === 'text') return `${hidden}[${node.text}]`;
  const children =
    typeof node.text === 'string' ? `[${node.text}]` : node.children.map(show).join('');
  if (node.kind === 'container') return children;
  const value = node.value === null || node.value === undefined ? '' : ` ${node.value}`;
  return `${hidden}<${node.type}${value}>${children}</${node.type}>`;
};

/** What a user sees of it: `show` without what is hidden. */
export const showVisible = (node: HostNode): string => {
  if (node.hidden) return '';
  if (node.kind === 'text') return `[${node.text}]`;
  const children =
    typeof node.text === 'string' ? `[${node.text}]` : node.children.map(showVisible).join('');
  if (node.kind === 'container') return children;
  const value = node.value === null || node.value === undefined ? '' : ` ${node.value}`;
  return `<${node.type}${value}>${children}</${node.type}>`;
};
