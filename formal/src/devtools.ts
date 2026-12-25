/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * React DevTools on the reconciler of the `devtools` build: the global hook, the
 * renderer interface, an agent, both ends of a bridge and a store. Nothing in
 * the bridge moves on its own: `deliver` passes on the oldest message.
 */
import {world} from './World.ts';
import {storage} from './devtools-globals.ts';
import {installHook} from '../.source/devtools/packages/react-devtools-shared/src/hook.js';
import {React, Reconciler, type Root} from './devtools-react.ts';
import Agent from '../.source/devtools/packages/react-devtools-shared/src/backend/agent.js';
import {initBackend} from '../.source/devtools/packages/react-devtools-shared/src/backend/index.js';
import Bridge from '../.source/devtools/packages/react-devtools-shared/src/bridge.js';
import Store from '../.source/devtools/packages/react-devtools-shared/src/devtools/store.js';

export {world};
export * from './devtools-react.ts';

export interface Message {
  readonly event: string;
  readonly payload: any;
}

/** The messages on their way, oldest first. */
export const wires = {
  toStore: [] as Array<Message>,
  toBackend: [] as Array<Message>,
};

const createWall = (outgoing: Array<Message>, receivers: Array<(message: Message) => void>) => ({
  listen: (receive: (message: Message) => void) => {
    receivers.push(receive);
    return () => {
      receivers.splice(receivers.indexOf(receive), 1);
    };
  },
  send: (event: string, payload: any) => {
    outgoing.push({event, payload});
  },
});

export interface DevTools {
  readonly hook: any;
  readonly agent: any;
  readonly store: any;
  readonly backendBridge: any;
  readonly frontendBridge: any;
  /** Passes the oldest message to the store. */
  readonly deliver: () => void;
  /** Passes the oldest message of the store to the backend. */
  readonly deliverToBackend: () => void;
  /** Passes every message of the store to the backend. */
  readonly settleBackend: () => void;
  /** Passes on every message, and those that they cause. */
  readonly settle: () => void;
}

const settings = {
  appendComponentStack: false,
  breakOnConsoleErrors: false,
  showInlineWarningsAndErrors: true,
  hideConsoleLogsInStrictMode: false,
  disableSecondConsoleLogDimmingInStrictMode: true,
};

/** What the page has before React loads. */
export const install = (filters: Array<any> = []): any => {
  const hook = installHook({}, filters, undefined) as any;
  hook.settings = settings;
  (globalThis as any).__REACT_DEVTOOLS_GLOBAL_HOOK__ = hook;
  (window as any).__REACT_DEVTOOLS_GLOBAL_HOOK__ = hook;
  storage.set('React::DevTools::componentFilters', JSON.stringify(filters));
  return hook;
};

/** Opens DevTools: a store, an agent and the bridge between them. */
export const connect = (hook: any): DevTools => {
  const storeReceivers: Array<(message: Message) => void> = [];
  const backendReceivers: Array<(message: Message) => void> = [];
  const frontendBridge = new (Bridge as any)(createWall(wires.toBackend, storeReceivers));
  const backendBridge = new (Bridge as any)(createWall(wires.toStore, backendReceivers));
  const store = new (Store as any)(frontendBridge);
  const agent = new (Agent as any)(backendBridge);
  initBackend(hook, agent, {}, false);
  const deliver = () => {
    const message = wires.toStore.shift();
    if (message !== undefined) storeReceivers.slice().forEach(receive => receive(message));
    world.runMicrotasks();
  };
  const deliverToBackend = () => {
    const command = wires.toBackend.shift();
    if (command !== undefined) backendReceivers.slice().forEach(receive => receive(command));
    world.runMicrotasks();
  };
  const settleBackend = () => {
    world.runMicrotasks();
    while (wires.toBackend.length > 0) deliverToBackend();
  };
  const settle = () => {
    settleBackend();
    while (wires.toStore.length > 0) {
      deliver();
      settleBackend();
    }
  };
  return {
    hook,
    agent,
    store,
    backendBridge,
    frontendBridge,
    deliver,
    deliverToBackend,
    settleBackend,
    settle,
  };
};

/** The tree of the store as text, such as `<App><Child:key></></>`, with the types of the elements if asked. */
export const showStore = (store: any, hasTypes = false): string => {
  const show = (id: number): string => {
    const element = store._idToElement.get(id);
    const key = element.key === null ? '' : `:${element.key}`;
    const children = element.children.map(show).join('');
    const type = hasTypes ? `#${element.type}` : '';
    return `<${element.displayName ?? 'root'}${key}${type}>${children}</>`;
  };
  return store.roots.map(show).join('');
};

/** What the filters of a user hide. */
export interface Hidden {
  /** Types of elements, as numbers of `frontend/types.js`. */
  readonly types: ReadonlyArray<number>;
  readonly names: ReadonlyArray<string>;
}

/** Tags of fibers, by `react-reconciler/src/ReactWorkTags.js`. */
const ACTIVITY = 31;
const CONSUMER = 9;
const FORWARD_REF = 11;
const FRAGMENT = 7;
const HOST_PORTAL = 4;
const HOST_ROOT = 3;
const HOST_TEXT = 6;
const MODE = 8;
const OFFSCREEN = 22;
const PROFILER = 12;
const PROVIDER = 10;
const SUSPENSE = 13;

/** Types of elements by the tag of their fiber, as in `frontend/types.js`. */
const elementTypes: Readonly<Record<number, number>> = {
  0: 5,
  1: 1,
  [HOST_ROOT]: 11,
  5: 7,
  [FRAGMENT]: 9,
  // See repros/bugs/devtools-consumer-filter.ts.
  [CONSUMER]: 9,
  [PROVIDER]: 2,
  [FORWARD_REF]: 6,
  // React sets no type for it: see repros/bugs/devtools-profiler-filter.ts.
  [PROFILER]: 9,
  [SUSPENSE]: 12,
  14: 8,
  15: 8,
  [ACTIVITY]: 17,
};

const getName = (fiber: any): string | null => {
  const {tag, type} = fiber;
  if (tag === SUSPENSE) return 'Suspense';
  if (tag === ACTIVITY) return 'Activity';
  if (tag === FRAGMENT) return 'Fragment';
  if (tag === PROFILER) return 'Profiler';
  if (tag === PROVIDER) return `${type.displayName ?? 'Context'}.Provider`;
  if (tag === CONSUMER) return `${type._context.displayName ?? 'Context'}.Consumer`;
  if (tag === FORWARD_REF) return type.render.name;
  if (tag === 14) return type.type.name;
  return typeof type === 'string' ? type : type?.name ?? null;
};

const isShown = (fiber: any, hidden: Hidden): boolean => {
  if (fiber.tag === HOST_ROOT) return true;
  if ([HOST_TEXT, HOST_PORTAL, MODE, OFFSCREEN].includes(fiber.tag)) return false;
  if (fiber.tag === FRAGMENT) return fiber.key !== null;
  return (
    !hidden.types.includes(elementTypes[fiber.tag]) && !hidden.names.includes(getName(fiber) ?? '')
  );
};

/** The fibers under `fiber` that a user sees: not the content of a suspended boundary. */
const getChildren = (fiber: any): Array<any> => {
  if (fiber.tag === OFFSCREEN && fiber.memoizedState !== null && fiber.return.tag === SUSPENSE)
    return [];
  const children = [];
  for (let child = fiber.child; child !== null; child = child.sibling) children.push(child);
  return children;
};

/** The tree that the store should have, in the form of `showStore`. It reads only the fibers. */
export const showFibers = (
  roots: ReadonlyArray<Root>,
  hidden: Hidden,
  hasTypes = false,
): string => {
  const show = (fiber: any): string => {
    const children = getChildren(fiber).map(show).join('');
    if (!isShown(fiber, hidden)) return children;
    const type = hasTypes ? `#${elementTypes[fiber.tag]}` : '';
    if (fiber.tag === HOST_ROOT) return `<root${type}>${children}</>`;
    const key = fiber.key === null ? '' : `:${fiber.key}`;
    return `<${getName(fiber)}${key}${type}>${children}</>`;
  };
  return roots
    .filter(root => root.fiberRoot.current.child !== null)
    .map(root => show(root.fiberRoot.current))
    .join('');
};

/**
 * The boundaries that the store should have. What a boundary shows while it is
 * suspended belongs to the boundary around it, and its content stays.
 */
export const showSuspenseFibers = (roots: ReadonlyArray<Root>, hidden: Hidden): string => {
  const showAll = (fiber: any): string => {
    let text = '';
    for (let child = fiber.child; child !== null; child = child.sibling) text += show(child);
    return text;
  };
  const show = (fiber: any): string => {
    if (fiber.tag !== SUSPENSE) return showAll(fiber);
    const content = fiber.child;
    const fallback = content.sibling === null ? '' : show(content.sibling);
    if (!isShown(fiber, hidden)) return showAll(content) + fallback;
    return `<Suspense${fiber.memoizedState === null ? '' : ' waits'}>${showAll(
      content,
    )}</>${fallback}`;
  };
  return roots
    .filter(root => root.fiberRoot.current.child !== null)
    .map(root => `<root>${showAll(root.fiberRoot.current)}</>`)
    .join('');
};

export const showSuspenseStore = (store: any): string => {
  const show = (id: number): string => {
    const node = store._idToSuspense.get(id);
    const name = node.parentID === 0 ? 'root' : node.isSuspended ? 'Suspense waits' : 'Suspense';
    return `<${name}>${node.children.map(show).join('')}</>`;
  };
  return store.roots.map(show).join('');
};

/**
 * The places of the components in the text of `showStore` or `showFibers`, such
 * as `0root.1App`: the index among the siblings and the name, after the parent.
 */
export const listPlaces = (text: string): Array<string> => {
  const places: Array<string> = [];
  const path: Array<{readonly place: string; children: number}> = [{place: '', children: 0}];
  for (const [, name] of text.matchAll(/<([^>]*)>/g)) {
    if (name === '/') {
      path.pop();
      continue;
    }
    const parent = path.at(-1)!;
    const place = `${parent.place}${parent.place && '.'}${parent.children++}${name}`;
    places.push(place);
    path.push({place, children: 0});
  }
  return places;
};
