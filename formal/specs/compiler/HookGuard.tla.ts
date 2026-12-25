// @mutant react-compiler-runtime/src/index.js :: setCurrent(originalDispatcher); => setCurrent(curr);
// @mutant react-compiler-runtime/src/index.js :: setCurrent(LazyGuardDispatcher); => ;
import * as React from '../../.source/compiler/packages/react/src/ReactClient.js';
import {$dispatcherGuard} from '../../.source/compiler/compiler/packages/react-compiler-runtime/src/index.js';

const MAX_DEPTH = 6;
const [PUSH_GUARD, POP_GUARD, PUSH_HOOK, POP_HOOK] = [0, 1, 2, 3];

/**
 * The guard reads `ReactCurrentDispatcher.current`, the place of React before 19. The internals of
 * this commit have `H` instead (https://github.com/react/react/issues/38188), so add the old one.
 */
const real = {useState: () => 'state', useMemoCache: (size: number) => new Array(size)};
const internals = (React as any).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
internals.ReactCurrentDispatcher = {current: real};
const getDispatcher = () => internals.ReactCurrentDispatcher.current;

let stack: Array<'body' | 'hook'> = [];
let isRejected = false;

/** Codegen puts the first guard before `try` or first in it, and the last one in `finally`. */
export const enterBody = () => {
  if (stack.length >= MAX_DEPTH) return;
  let isThrown = false;
  try {
    ($dispatcherGuard as any)(PUSH_GUARD);
  } catch {
    isThrown = true;
    ($dispatcherGuard as any)(POP_GUARD);
  }
  if (!isThrown) stack = [...stack, 'body'];
  isRejected = isThrown;
};

export const enterHook = () => {
  if (stack.at(-1) !== 'body' || stack.length >= MAX_DEPTH) return;
  ($dispatcherGuard as any)(PUSH_HOOK);
  stack = [...stack, 'hook'];
  isRejected = false;
};

export const leave = () => {
  const last = stack.at(-1);
  if (last === undefined) return;
  ($dispatcherGuard as any)(last === 'body' ? POP_GUARD : POP_HOOK);
  stack = stack.slice(0, -1);
  isRejected = false;
};

export const callHook = () => {
  try {
    getDispatcher().useState();
    isRejected = false;
  } catch {
    isRejected = true;
  }
};

/** The compiler doesn't put a guard around the call that gets the memo cache. */
export const memoCacheAlwaysWorks = () => getDispatcher().useMemoCache(2).length === 2;

/** @refines ./HookGuard.tla */
export const refinesHookGuard = () => ({
  stack,
  dispatcher: getDispatcher() === real ? 'react' : 'guard',
  isRejected,
});
