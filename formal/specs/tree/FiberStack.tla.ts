// @mutant react-reconciler/src/ReactFiberStack.js :: valueStack[index] = cursor.current; => valueStack[index] = value;
import {
  createCursor,
  pop,
  push,
} from '../../.source/tree/packages/react-reconciler/src/ReactFiberStack.js';

const limit = 4;
const cursors = [createCursor(0), createCursor(0)];
const fiber: any = {};
/** What the pushes replaced, and what the cursors were before each. */
let pushed: ReadonlyArray<{cursor: number; seen: ReadonlyArray<number>}> = [];

const read = () => cursors.map(cursor => cursor.current);

export const pushValue = (cursor: 1 | 2, value: 0 | 1) => {
  if (pushed.length === limit) return;
  pushed = [...pushed, {cursor, seen: read()}];
  push(cursors[cursor - 1], value, fiber);
};

export const popValue = () => {
  const last = pushed.at(-1);
  if (last === undefined) return;
  pushed = pushed.slice(0, -1);
  pop(cursors[last.cursor - 1], fiber);
};

/** @refines ./FiberStack.tla */
export const refinesFiberStack = () => ({
  current: read(),
  stack: pushed.map(({cursor, seen}) => ({cursor, value: seen[cursor - 1]})),
  seen: pushed.map(({seen}) => seen),
});
