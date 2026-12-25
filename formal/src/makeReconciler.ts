/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** What the entry points of the `client-browser` builds share. Each passes the modules of its own build. */
import type {HostNode, Root} from './client.ts';
import {world} from './World.ts';

type Module = Record<string, any>;

/** The priorities of `ReactEventPriorities.js`. */
const priorities = {discrete: 2, continuous: 8, default: 32, idle: 268435456} as const;
export type EventPriority = keyof typeof priorities;

export const makeReconciler = (Reconciler: Module, host: Module, Scheduler: Module) => {
  world.requestPaint = Scheduler.unstable_requestPaint;
  // A yield takes no new id here: React reuses its task, and only a host without microtasks
  // schedules another one at each yield. So a model may yield as often as it wants.
  world.yields = Infinity;

  const createRoot = (): Root => {
    const container = host.createHostContainer() as HostNode;
    const errors: Array<Root['errors'][number]> = [];
    const report = (kind: Root['errors'][number]['kind']) => (error: unknown) => {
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
  };

  return {
    createRoot,
    flushSync: <A>(run: () => A): A => Reconciler.flushSyncFromReconciler(run),
    /** Runs a handler of an event of this priority, as React DOM does, then the microtasks. */
    dispatch: <A>(priority: EventPriority, run: () => A): A => {
      const previous = host.browser.eventPriority;
      host.browser.eventPriority = priorities[priority];
      try {
        return world.event(run);
      } finally {
        host.browser.eventPriority = previous;
      }
    },
  };
};

/** `React.Component`, whose source has no types here. */
export type ComponentClass = new <Props, State>(props: Props) => {
  props: Props;
  state: State;
  setState: (update: (state: State) => Partial<State> | null, callback?: () => void) => void;
};

/** The same as `show` of `client.ts`, which would load another build of React. */
export const show = (node: HostNode): string => {
  const hidden = node.hidden === true ? '-' : '';
  if (node.kind === 'text') return `${hidden}[${node.text}]`;
  const children = node.children.map(show).join('');
  if (node.kind === 'container') return children;
  const value = node.value === null || node.value === undefined ? '' : ` ${node.value}`;
  return `${hidden}<${node.type ?? node.kind}${value}>${children}</${node.type ?? node.kind}>`;
};
