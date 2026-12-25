// @mutant react/src/ReactAct.js :: prevActQueue !== null ? prevActQueue : []); => []);
// @mutant react/src/ReactAct.js :: queue.splice(0, i); => queue.splice(0, i + 1);
// @mutant react/src/ReactAct.js :: for (; i < queue.length; i++) { => for (const length = queue.length; i < length; i++) {
import './ConsoleHost.ts';
import {world} from '../../src/World.ts';
import './Channel.ts';
import {act} from '../../.source/isomorphic-dev/packages/react/src/ReactAct.js';
import InternalsClient from '../../.source/isomorphic-dev/packages/react/src/ReactSharedInternalsClient.js';

/** What a task of a renderer does: end, schedule another task, or suspend once. */
type Kind = 'plain' | 'spawns' | 'waits';

const Internals = InternalsClient as any;
const limit = 4;
const ran: Array<number> = [];
/** The callbacks of the promises of the open scopes, the outermost first. */
const scopes: Array<() => void> = [];
let made = 0;
let opened = 0;
let phase: 'idle' | 'open' | 'flushing' = 'idle';
let done = 0;
let misuse = 0;
/** Tasks that waiting ones will schedule. */
let reserved = 0;

console.error = () => {
  misuse++;
};

const schedule = (kind: Kind) => {
  const id = ++made;
  let isWaiting = kind === 'waits';
  const task = () => {
    if (isWaiting) {
      isWaiting = false;
      Internals.didUsePromise = true;
      return task;
    }
    ran.push(id);
    if (kind === 'spawns') {
      reserved--;
      schedule('plain');
    }
    return null;
  };
  Internals.actQueue.push(Object.assign(task, {id}));
};

const cost = (kind: Kind) => (kind === 'spawns' ? 2 : 1);
/** A renderer schedules a task, in a scope or in a microtask after it. */
export const enqueue = (kind: Kind) => {
  if (Internals.actQueue === null || made + reserved + cost(kind) > limit) return;
  if (kind === 'spawns') reserved++;
  schedule(kind);
};
export const syncAct = (kind: 'plain' | 'spawns', nested: 'nothing' | 'plain') => {
  if (phase === 'flushing') return;
  if (made + reserved + cost(kind) + (nested === 'plain' ? 1 : 0) > limit || done === 2) return;
  if (kind === 'spawns') reserved++;
  act(() => {
    schedule(kind);
    if (nested === 'plain') act(() => schedule('plain'));
  });
  if (phase === 'idle') done++;
};

export const openAct = () => {
  if (phase === 'flushing' || opened === 2) return;
  opened++;
  phase = 'open';
  let resolve: () => void = () => {};
  const result: any = act(
    () =>
      ({
        then(onResolve: any) {
          resolve = () => onResolve(undefined);
        },
      } as any),
  );
  const isOutermost = scopes.length === 0;
  result.then(
    () => {
      if (!isOutermost) return;
      phase = 'idle';
      done++;
    },
    () => {
      misuse++;
    },
  );
  world.runMicrotasks();
  scopes.push(resolve);
};

/** @fair */
export const closeAct = () => {
  const resolve = scopes.pop();
  if (resolve === undefined) return;
  if (scopes.length === 0) phase = 'flushing';
  resolve();
  world.runMicrotasks();
};

/** @fair */
export const macrotask = () => {
  world.runTask();
};

export const reportsNothing = () => misuse === 0;

/** @alwaysEventually */
export const finishes = () => phase === 'idle' && world.idle;

/** @refines ./Act.tla */
export const refinesAct = () => ({
  scopes: scopes.length,
  phase,
  installed: Internals.actQueue !== null,
  queue: ((Internals.actQueue ?? []) as Array<{id: number}>).map(task => task.id),
  ran: [...ran],
  done,
});
