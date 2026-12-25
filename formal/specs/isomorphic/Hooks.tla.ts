// @mutant react/src/ReactHooks.js :: return dispatcher.useReducer(reducer, initialArg, init); => return dispatcher.useReducer(reducer, initialArg);
// @mutant react/src/ReactHooks.js :: return dispatcher.useLayoutEffect(create, deps); => return dispatcher.useEffect(create, deps);
// @mutant react/src/ReactNoopUpdateQueue.js :: didWarnStateUpdateForUnmountedComponent[warningKey] = true; => ;
// @mutant react/src/ReactBaseClasses.js :: partialState != null => true
// @mutant shared/ReactOwnerStackReset.js :: lastResetTime = now; => ;
import './ConsoleHost.ts';
import {check, world} from '../../src/World.ts';
import * as React from '../../.source/isomorphic-dev/packages/react/src/ReactClient.js';
import {getCacheForType} from '../../.source/isomorphic-dev/packages/react/src/ReactHooks.js';
import InternalsClient from '../../.source/isomorphic-dev/packages/react/src/ReactSharedInternalsClient.js';
import {resetOwnerStackLimit} from '../../.source/isomorphic-dev/packages/shared/ReactOwnerStackReset.js';
import {useSubscription as subscription} from '../../.source/isomorphic-dev/packages/use-subscription/src/useSubscription.js';
import {useSyncExternalStore as shim} from '../../.source/isomorphic-dev/packages/use-sync-external-store/src/useSyncExternalStoreShim.js';

type Hook =
  | 'useState'
  | 'useReducer'
  | 'useRef'
  | 'useEffect'
  | 'useInsertionEffect'
  | 'useLayoutEffect'
  | 'useCallback'
  | 'useMemo'
  | 'useImperativeHandle'
  | 'useDebugValue'
  | 'useTransition'
  | 'useDeferredValue'
  | 'useId'
  | 'useSyncExternalStore'
  | 'use'
  | 'useEffectEvent'
  | 'useOptimistic'
  | 'useActionState'
  | 'useContext';

const Internals = InternalsClient as any;
const useSubscription = subscription as any;
/** How many arguments each hook has in the docs. */
const arities: Record<Hook, number> = {
  useState: 1,
  useReducer: 3,
  useRef: 1,
  useEffect: 2,
  useInsertionEffect: 2,
  useLayoutEffect: 2,
  useCallback: 2,
  useMemo: 2,
  useImperativeHandle: 3,
  useDebugValue: 2,
  useTransition: 0,
  useDeferredValue: 2,
  useId: 0,
  useSyncExternalStore: 3,
  use: 1,
  useEffectEvent: 1,
  useOptimistic: 2,
  useActionState: 3,
  useContext: 1,
};
const messages: Array<string> = [];
console.error = (message: string) => void messages.push(message);
console.warn = (message: string) => void messages.push(message);

const dispatcher = (calls: Array<[string, Array<unknown>]>, result: unknown) => {
  const hooks: any = {};
  for (const name of [...Object.keys(arities), 'useMemoCache']) {
    hooks[name] = (...args: Array<unknown>) => {
      calls.push([name, args]);
      return result;
    };
  }
  return hooks;
};
const withDispatcher = <A>(hooks: unknown, run: () => A): A => {
  Internals.H = hooks;
  try {
    return run();
  } finally {
    Internals.H = null;
  }
};

/** Each hook of `react` is the hook of the renderer that renders now. */
export const reachesTheRenderer = (hook: Hook) => {
  const args = [{a: 1}, {b: 2}, {c: 3}].slice(0, arities[hook]);
  const calls: Array<[string, Array<unknown>]> = [];
  const result = {};
  messages.length = 0;
  const returned = withDispatcher(dispatcher(calls, result), () => (React as any)[hook](...args));
  check(returned === result, 'The result');
  check(calls.length === 1 && calls[0][0] === hook, 'The hook');
  check(calls[0][1].length === args.length, 'The number of arguments');
  check(
    args.every((arg, index) => calls[0][1][index] === arg),
    'The arguments',
  );
  check(messages.length === 0, 'No message');
};

/** "Hooks can only be called inside of the body of a function component." */
export const failsOutsideOfRender = (hook: Hook) => {
  messages.length = 0;
  let isThrown = false;
  try {
    (React as any)[hook]({});
  } catch (error) {
    isThrown = error instanceof TypeError;
  }
  check(isThrown && messages.length === 1, 'It throws, with one message');
  check(messages[0].startsWith('Invalid hook call. Hooks can only be called inside'), messages[0]);
  messages.length = 0;
};

/** The compiler's cache, `use-subscription` and the shim use hooks of the renderer too. */
export const reachesTheRendererFromPackages = (from: 'compiler' | 'subscription' | 'shim') => {
  const calls: Array<[string, Array<unknown>]> = [];
  const result = {};
  const subscribe: any = () => () => {};
  const getCurrentValue = () => 1;
  const returned = withDispatcher(dispatcher(calls, result), () =>
    from === 'compiler'
      ? (React as any).__COMPILER_RUNTIME.c(4)
      : from === 'shim'
      ? shim(subscribe, getCurrentValue)
      : useSubscription({subscribe, getCurrentValue}),
  );
  const [name, args] = calls[0];
  check(returned === result && calls.length === 1, 'The result');
  if (from === 'compiler') check(name === 'useMemoCache' && args[0] === 4, 'useMemoCache');
  else {
    check(name === 'useSyncExternalStore', name);
    check(args[0] === subscribe && args[1] === getCurrentValue, 'The arguments');
  }
};

/** Without a cache each call makes a value, and with one the cache does. */
export const asksTheCache = (kind: 'none' | 'without' | 'with') => {
  const make = () => 'made';
  Internals.A =
    kind === 'none' ? null : kind === 'without' ? {} : {getCacheForType: (type: unknown) => type};
  const result: unknown = getCacheForType(make);
  Internals.A = null;
  check(result === (kind === 'with' ? make : 'made'), 'getCacheForType');
  check(React.cacheSignal() === null, 'cacheSignal');
};

/** `captureOwnerStack` gives the stack of the renderer, or null outside of one. */
export const capturesOwnerStacks = (stack: 'none' | '' | 'at App') => {
  Internals.getCurrentStack = stack === 'none' ? null : () => stack;
  const result = React.captureOwnerStack();
  Internals.getCurrentStack = null;
  check(result === (stack === 'none' ? null : stack), 'The stack');
};

/** Objects, functions and nothing are states. The updater of the renderer gets the rest of the call. */
export const setsState = (
  base: 'Component' | 'PureComponent',
  kind: 'object' | 'function' | 'null' | 'undefined' | 'text' | 'number',
) => {
  const calls: Array<Array<unknown>> = [];
  const push = (...args: Array<unknown>) => void calls.push(args);
  const props = {};
  const context = {};
  const instance = new (React as any)[base](props, context, {
    enqueueSetState: push,
    enqueueForceUpdate: push,
  });
  check(instance.props === props && instance.context === context, 'props and context');
  check(instance instanceof (React as any).Component, 'Its class');
  check(instance.isPureReactComponent === (base === 'PureComponent' ? true : undefined), 'pure');
  const state = {
    object: {},
    function: () => {},
    null: null,
    undefined: undefined,
    text: 't',
    number: 1,
  }[kind];
  const callback = () => {};
  let isThrown = false;
  try {
    instance.setState(state, callback);
  } catch {
    isThrown = true;
  }
  check(isThrown === (kind === 'text' || kind === 'number'), 'It throws');
  if (!isThrown) {
    check(
      calls[0][0] === instance && calls[0][1] === state && calls[0][2] === callback,
      'setState',
    );
  }
  calls.length = 0;
  instance.forceUpdate(callback);
  check(calls[0][0] === instance && calls[0][1] === callback, 'forceUpdate');
};

/** Updates before the mount do nothing, with one message for each class and method. */
const methods = ['setState', 'forceUpdate'] as const;
const updateBeforeMount = (name: string, first: string, second: string) => {
  class Unmounted extends (React as any).Component {}
  Object.defineProperty(Unmounted, 'name', {value: name});
  const instance: any = new (Unmounted as any)({});
  const before = messages.length;
  for (const method of [first, second, first]) instance[method]({});
  check(instance.state === undefined && !instance.updater.isMounted(instance), 'Nothing changes');
  return messages.splice(before).length;
};
// Classes that had their message add no states to the check, so this comes before it.
for (const first of methods) {
  for (const second of methods) {
    const count = updateBeforeMount(`${first} ${second}`, first, second);
    check(count === (first === second ? 1 : 2), 'One message for each method');
  }
}

export const warnsOnce = (
  first: 'setState' | 'forceUpdate',
  second: 'setState' | 'forceUpdate',
) => {
  check(updateBeforeMount(`${first} ${second}`, first, second) === 0, 'Another message');
};

/** The limit of owner stacks starts again after a second, and not before. */
let expected = 0;
let lastReset = 0;
export const resetsOwnerStacks = (time: 500 | 501 | 1000) => {
  if (world.now > 1500) return;
  world.now += time;
  Internals.recentlyCreatedOwnerStacks = ++expected;
  resetOwnerStackLimit();
  if (world.now - lastReset > 1000) {
    expected = 0;
    lastReset = world.now;
  }
  check(Internals.recentlyCreatedOwnerStacks === expected, 'The number of stacks');
};
