/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The panel of DevTools that shows the props of a component, without a page:
 * `InspectedElementContextController` with a store and a small backend. Requests wait in
 * `requests` until `answer` takes the oldest.
 */
import {createRoot, flushSync, provide, React, world} from './devtools-react.ts';
import {addRoot, createStore, mount} from './devtools-store.ts';
import {
  BridgeContext,
  StoreContext,
} from '../.source/devtools/packages/react-devtools-shared/src/devtools/views/context.js';
import FetchFileWithCachingContext from '../.source/devtools/packages/react-devtools-shared/src/devtools/views/Components/FetchFileWithCachingContext.js';
import HookNamesModuleLoaderContext from '../.source/devtools/packages/react-devtools-shared/src/devtools/views/Components/HookNamesModuleLoaderContext.js';
import {SettingsContext} from '../.source/devtools/packages/react-devtools-shared/src/devtools/views/Settings/SettingsContext.js';
import {TreeStateContext} from '../.source/devtools/packages/react-devtools-shared/src/devtools/views/Components/TreeContext.js';
import {
  InspectedElementContext,
  InspectedElementContextController,
} from '../.source/devtools/packages/react-devtools-shared/src/devtools/views/Components/InspectedElementContext.js';
import EventEmitter from '../.source/devtools/packages/react-devtools-shared/src/events.js';

export type Component = 2 | 3;

const PAGE = 1;
const store = createStore();
addRoot(store, PAGE);
for (const id of [2, 3]) mount(store, PAGE, PAGE, {id, name: 'App'});

interface Request {
  readonly id: Component;
  readonly requestID: number;
  readonly path: ReadonlyArray<string> | null;
  readonly forceFullData: boolean;
}
export const requests: Array<Request> = [];
const bridge = new (EventEmitter as any)();
bridge.send = (event: string, request: Request) => {
  if (event === 'inspectElement') requests.push(request);
};

/** What finds the names of Hooks. A spec that needs them sets it before it selects a component. */
export const names = {
  /** The module that the panel loads once, or null for a panel that can't name Hooks. */
  loader: null as (() => PromiseLike<unknown>) | null,
  /** Whether the setting asks for names of every component. */
  isDefault: false,
  /** What the backend says about the Hooks of a component. */
  getHooks: (_id: Component): unknown => null,
};

/** What `inspectElement` of a renderer does: `Inspection.tla.ts` checks the real one. */
export const versions = {2: 0, 3: 0};
export const backend = {recent: 0, isStale: false, hasPart: false};
const createData = (id: Component, hasPart: boolean) =>
  hasPart
    ? {
        data: {version: versions[id], part: {version: versions[id]}},
        cleaned: [],
        unserializable: [],
      }
    : {
        data: {version: versions[id], part: {type: 'object', name: 'Object', inspectable: true}},
        cleaned: [['part']],
        unserializable: [],
      };
const answerRequest = ({id, requestID, path, forceFullData}: Request) => {
  if (path !== null) backend.hasPart = true;
  const base = {id, responseID: requestID};
  if (backend.recent === id && !forceFullData && !backend.isStale)
    return path === null
      ? {...base, type: 'no-change'}
      : {
          ...base,
          type: 'hydrated-path',
          path,
          value: {data: {version: versions[id]}, cleaned: [], unserializable: []},
        };
  if (backend.recent !== id || forceFullData) backend.hasPart = false;
  backend.recent = id;
  backend.isStale = false;
  return {
    ...base,
    type: 'full-data',
    value: {
      id,
      props: createData(id, backend.hasPart),
      hooks: names.getHooks(id),
      state: null,
      context: null,
      suspendedBy: null,
      owners: null,
    },
  };
};

/** `selected` is the component that the user picked, and `shown` what the panel says: the version, and that of the part. */
export const inspector = {
  selected: null as Component | null,
  shown: '',
  errors: [] as ReadonlyArray<unknown>,
};
let panel: any = null;
/** The names that the panel shows, or null. */
export const getHookNames = (): ReadonlyMap<string, string> | null => panel.hookNames;
export const toggleHookNames = async () => {
  flushSync(() => panel.toggleParseHookNames());
  await settle();
};
/** The page tells that it is about to show new code. */
export const announceRefresh = async () => {
  bridge.emit('fastRefreshScheduled');
  await settle();
};
const Panel = () => {
  panel = React.useContext(InspectedElementContext as any);
  const props = panel.inspectedElement?.props;
  return React.createElement('p', {
    value: props ? `${props.version} ${props.part.version ?? 'closed'}` : 'nothing',
  });
};
const h = React.createElement as any;
const root = createRoot();
inspector.errors = root.errors;
/** React waits for a promise of its own. */
const settle = async () => {
  for (let job = 0; job < 6; job++) await null;
  world.settle();
  for (let job = 0; job < 6; job++) await null;
  world.settle();
  [inspector.shown] = root.container.children
    .filter((child: any) => !child.hidden)
    .map((child: any) => child.value);
};
/** The number of times that the user opened the Components tab. */
let openings = 1;
/** A selection is a transition, as in `TreeContext.js`: the panel shows what it has until then. */
const render = async () => {
  React.startTransition(() =>
    root.render(
      provide(
        [
          [BridgeContext, bridge],
          [StoreContext, store],
          [TreeStateContext, {inspectedElementID: inspector.selected}],
          [FetchFileWithCachingContext, null],
          [HookNamesModuleLoaderContext, names.loader],
          [SettingsContext, {parseHookNames: names.isDefault}],
        ],
        h(
          React.Suspense,
          {fallback: h('p', {value: 'waits'})},
          h(InspectedElementContextController, {key: openings}, h(Panel)),
        ),
      ),
    ),
  );
  await settle();
};
await render();

export {settle};
export const select = async (id: Component) => {
  inspector.selected = id;
  await render();
};
/** The user looks at another tab of DevTools and comes back. */
export const reopen = async () => {
  openings++;
  await render();
};
/** The page changes the props of a component. */
export const change = (id: Component) => {
  versions[id]++;
  if (backend.recent === id) backend.isStale = true;
};
/** Whether the panel shows the selected component, and has left out its part. */
export const isClosed = () =>
  panel.inspectedElement?.id === inspector.selected && inspector.shown.endsWith('closed');
/** The user expands an object that the backend has left out. */
export const expand = async () => {
  flushSync(() => panel.inspectPaths(['props', 'part']));
  await settle();
};
/** Returns the component of the request. */
export const answer = async (): Promise<Component | null> => {
  const request = requests.shift();
  if (request === undefined) return null;
  bridge.emit('inspectedElement', answerRequest(request));
  await settle();
  return request.id;
};
/** Whether a second is over soon, after which the panel asks again. */
export const canPoll = () => world.timers.some(({at}) => at === world.now + 1000);
/** The next round of requests, long before the panel gives up on one. */
export const poll = async () => {
  world.now += 1000;
  const due = world.timers.filter(({at}) => at === world.now);
  world.timers = world.timers.filter(({at}) => at > world.now);
  due.forEach(({run}) => run());
  await settle();
};
