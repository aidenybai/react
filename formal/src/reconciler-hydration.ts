/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * A page from the server for the `client-browser` build. The nodes are flat:
 * a boundary is its start, its content, and its end, as in the HTML.
 */
import type {HostNode} from './client.ts';
import {host, Reconciler, world} from './reconciler.ts';

type ServerNode = HostNode & {hydrated?: boolean};
type Fiber = {child: Fiber; sibling: Fiber; memoizedState: any} | null;

export const serverNode = (type: string, value: unknown): ServerNode =>
  ({kind: 'element', type, value, hidden: false, children: []} as any);

/** The start of a `Suspense` or an `Activity`, its content and its end. */
export const serverBoundary = (
  kind: 'suspense' | 'activity',
  content: Array<ServerNode>,
): Array<ServerNode> => [
  {kind, hidden: false, children: []} as any,
  ...content,
  {kind: 'end', hidden: false, children: []} as any,
];

/** What `hydrateRoot` does. The errors of all three callbacks go to `errors`. */
export const hydrate = (element: unknown, nodes: Array<ServerNode>) => {
  const container = host.createHostContainer() as any;
  container.children = nodes;
  host.browser.serverContainer = container;
  const errors: Array<string> = [];
  const report = (kind: string) => (error: any) => {
    errors.push(`${kind} ${error.message}`);
  };
  const root: any = world.event(() =>
    Reconciler.createHydrationContainer(
      element as any,
      null,
      container,
      1,
      null,
      false,
      null,
      '',
      report('uncaught') as any,
      report('caught') as any,
      report('recoverable') as any,
      () => {},
      null,
      null,
    ),
  );
  const findIn = (fiber: Fiber, boundary: ServerNode): Fiber => {
    for (let next = fiber; next !== null; next = next.sibling) {
      if (next.memoizedState?.dehydrated === boundary) return next;
      const found = findIn(next.child, boundary);
      if (found !== null) return found;
    }
    return null;
  };
  return {
    container: container as {children: Array<ServerNode>},
    errors,
    /** The fiber of a boundary that isn't hydrated yet, which React DOM finds for an event. */
    findBoundary: (boundary: ServerNode): any => findIn(root.current, boundary),
  };
};
