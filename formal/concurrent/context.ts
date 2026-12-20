/**
 * Layer 3 — Shared Context Propagation & Memo Bailout Interaction
 *
 * Imports Layer 0:
 *   - ../core/lanes.ts
 *   - ../core/flags.ts
 *   - ../core/fiber.ts
 *
 * Single source of truth mirrored from:
 *   packages/react-reconciler/src/ReactFiberNewContext.js
 *     (pushProvider, popProvider, propagateContextChange, scheduleContextWorkOnParentPath)
 */

import { type DoubleBufferedTree, markUpdateLaneFromFiberToRoot } from "../core/fiber.ts";
import { DidPropagateContext } from "../core/flags.ts";
import { type Lane } from "../core/lanes.ts";

export interface ContextState {
  currentValue: number;
  valueStack: number[];
}

export function createContextState(defaultValue: number = 0): ContextState {
  return {
    currentValue: defaultValue,
    valueStack: [],
  };
}

/**
 * Mirrors pushProvider (ReactFiberNewContext.js:82–127).
 */
export function pushProvider(ctx: ContextState, nextValue: number): void {
  ctx.valueStack.push(ctx.currentValue);
  ctx.currentValue = nextValue;
}

/**
 * Mirrors popProvider (ReactFiberNewContext.js:129–153).
 */
export function popProvider(ctx: ContextState): void {
  if (ctx.valueStack.length > 0) {
    ctx.currentValue = ctx.valueStack.pop()!;
  }
}

/**
 * Mirrors propagateContextChanges + scheduleContextWorkOnParentPath
 * (ReactFiberNewContext.js:155–265):
 * Even when an intermediate fiber is a React.memo component whose props didn't change,
 * propagating context marks the consumer's `lanes` and bubbles `renderLanes` into every
 * ancestor's `childLanes` (including the MemoComponent!) so bailout descends into the consumer.
 */
export function propagateContextChange(
  tree: DoubleBufferedTree,
  providerId: number,
  consumerIds: number[],
  renderLane: Lane,
): void {
  if (tree.wipActive) {
    tree.wip[providerId].flags |= DidPropagateContext;
  }
  for (let i = 0; i < consumerIds.length; i++) {
    markUpdateLaneFromFiberToRoot(tree, consumerIds[i], renderLane);
  }
}
