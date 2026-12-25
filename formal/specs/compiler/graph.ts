/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** How a block ends: a return, a throw, or the blocks that may follow. */
export type End = 'return' | 'throw' | ReadonlyArray<number>;

export const getNext = (end: End): ReadonlyArray<number> => (typeof end === 'string' ? [] : end);

/** What the passes read of a function, with its blocks in reverse postorder, as the compiler keeps them. */
export const makeFunction = (ends: ReadonlyArray<End>): any => {
  const seen = new Set<number>();
  const order: Array<number> = [];
  const visit = (id: number) => {
    if (seen.has(id)) return;
    seen.add(id);
    for (const next of getNext(ends[id])) visit(next);
    order.unshift(id);
  };
  visit(0);
  const blocks = new Map<number, any>();
  for (const id of order) {
    const end = ends[id];
    const terminal =
      typeof end === 'string'
        ? {kind: end}
        : end.length === 1
        ? {kind: 'goto', block: end[0]}
        : {kind: 'if', consequent: end[0], alternate: end[1], fallthrough: end[1]};
    const preds = new Set(order.filter(from => getNext(ends[from]).includes(id)));
    blocks.set(id, {id, kind: 'block', instructions: [], terminal, preds, phis: new Set()});
  }
  return {body: {entry: 0, blocks}, env: {nextBlockId: ends.length}};
};

/** A node and its dominators, up to the entry. A broken tree may have a cycle, where this stops. */
export const getChain = (tree: any, id: number): Array<number> => {
  const chain: Array<number> = [];
  let current: number | null = id;
  while (current !== null && !chain.includes(current)) {
    chain.push(current);
    current = tree.get(current);
  }
  return chain;
};
