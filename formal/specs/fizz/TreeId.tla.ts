// The ids of `useId`: the same on the server and the client, and each one once in a tree.
// @mutant react-server/src/ReactFizzTreeContext.js :: .padStart(numberOfOverflowBits / 5, '0') => .padStart(0, '0')
// @mutant react-reconciler/src/ReactFiberTreeContext.js :: const slot = index + 1; => const slot = index;
import {check} from '../../src/World.ts';
import {isFirst} from './Law.ts';
import {clientId, serverId, type Step} from './TreeId.ts';

type Total = 1 | 2 | 3 | 4 | 31 | 32 | 1000;
type Depth = 0 | 1 | 2 | 5 | 6 | 7 | 14 | 15 | 29 | 30 | 31;

const last = (total: number): number => total - 1;

/** `useId` in a component that renders again after hydration needs the id that the server wrote. */
export const clientHasTheIdsOfTheServer = (depth: Depth, total: Total, next: Total) => {
  if (!isFirst()) return;
  const path: Array<Step> = [];
  for (let level = 0; level < depth; level++) path.push([total, level % total]);
  path.push([next, 0]);
  check(serverId(path) === clientId(path), 'the ids of the first child differ');
  path[depth] = [next, last(next)];
  check(serverId(path) === clientId(path), 'the ids of the last child differ');
};

/** Below one component: its own id, those of its children, and those of their children. */
export const idsAreUnique = (depth: Depth, total: Total, next: 1 | 2 | 32) => {
  if (!isFirst()) return;
  const path: Array<Step> = [];
  for (let level = 0; level < depth; level++) path.push([total, last(total)]);
  const ids: Array<string> = path.length === 0 ? [] : [serverId(path)];
  const count = Math.min(total, 33);
  for (let index = 0; index < count; index++) {
    const child: Array<Step> = [...path, [total, index]];
    ids.push(serverId(child), serverId([...child, [next, 0]]));
    if (next > 1) ids.push(serverId([...child, [next, last(next)]]));
  }
  check(new Set(ids).size === ids.length, 'two components have one id');
};
