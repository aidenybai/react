/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The ids of a tree, as the server and the client make them. */
import * as Server from '../../.source/fizz-text/packages/react-server/src/ReactFizzTreeContext.js';
import * as Client from '../../.source/dom/packages/react-reconciler/src/ReactFiberTreeContext.js';

/** A component at `index` of the `total` children of the component before it. */
export type Step = readonly [total: number, index: number];

export const serverId = (path: ReadonlyArray<Step>): string => {
  let context = Server.emptyTreeContext;
  for (const [total, index] of path) context = Server.pushTreeContext(context, total, index);
  return Server.getTreeId(context);
};

/** The client walks down the same path, and back up, as in hydration. */
export const clientId = (path: ReadonlyArray<Step>): string => {
  const fibers = path.map(() => ({flags: 0, return: null} as any));
  path.forEach(([total, index], depth) => {
    Client.pushTreeFork(fibers[depth], total);
    Client.pushTreeId(fibers[depth], total, index);
  });
  const id = Client.getTreeId();
  for (const fiber of [...fibers].reverse()) Client.popTreeContext(fiber);
  return id;
};
