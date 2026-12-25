// @mutant use-sync-external-store/src/useSyncExternalStoreShimClient.js :: inst.getSnapshot = getSnapshot; => ;
// @mutant use-sync-external-store/src/useSyncExternalStoreShimClient.js :: return !is(prevValue, nextValue); => return false;
// @mutant use-sync-external-store/src/useSyncExternalStoreShimClient.js :: }, [subscribe, value, getSnapshot]); => }, []);
// @mutant use-sync-external-store/src/useSyncExternalStoreShimClient.js :: }, [subscribe]); => }, []);
import {React, createRoot, flushSync, show, world} from '../../src/client.ts';
import {useSyncExternalStore as client} from '../../.source/client/packages/use-sync-external-store/src/useSyncExternalStoreShimClient.js';
import {useSyncExternalStore as server} from '../../.source/client/packages/use-sync-external-store/src/useSyncExternalStoreShimServer.js';

type Name = 'a' | 'b';
type Field = 'x' | 'y';
/** Who writes while React commits: a layout effect of a child or of a sibling, or a passive one. */
type Writer = 'nobody' | 'layout' | 'passive';

const limit = 2;
let events = 0;
const makeStore = () => ({x: 0, y: 0, listeners: new Set<() => void>()});
const stores = {a: makeStore(), b: makeStore()};
const subscribers = {
  a: (listener: () => void) => subscribe('a', listener),
  b: (listener: () => void) => subscribe('b', listener),
};
const reads = {
  a: {x: () => stores.a.x, y: () => stores.a.y},
  b: {x: () => stores.b.x, y: () => stores.b.y},
};
let props: {store: Name; field: Field; writer: Writer} | null = {
  store: 'a',
  field: 'y',
  writer: 'nobody',
};

const subscribe = (name: Name, listener: () => void) => {
  stores[name].listeners.add(listener);
  return () => void stores[name].listeners.delete(listener);
};

const write = (name: Name, field: Field) => {
  stores[name][field]++;
  for (const listener of [...stores[name].listeners]) listener();
};

const Reader = ({store, field}: {store: Name; field: Field}) =>
  React.createElement('i', {value: client(subscribers[store], reads[store][field])});

const Writes = ({store, field, writer}: NonNullable<typeof props>) => {
  React.useLayoutEffect(() => {
    if (writer === 'layout') write(store, field);
  }, [store, field, writer]);
  React.useEffect(() => {
    if (writer === 'passive') write(store, field);
  }, [store, field, writer]);
  return null;
};

const root = createRoot();
const render = () => {
  root.render(
    props === null
      ? null
      : React.createElement(
          React.Fragment,
          null,
          React.createElement(Reader, {key: 1, ...props} as any),
          React.createElement(Writes, {key: 2, ...props} as any),
          React.createElement(Reader, {key: 3, store: props.store, field: 'x'} as any),
        ),
  );
};

/** The shim is for versions of React whose updates are synchronous, so each event is. */
const run = (event: () => void) => {
  events++;
  world.event(() => flushSync(event));
  world.settle();
};

run(render);
events = 0;

export const update = (name: Name, field: Field) => {
  if (events < limit) run(() => write(name, field));
};

export const display = (store: Name, field: Field, writer: Writer) => {
  if (events === limit) return;
  props = {store, field, writer};
  run(render);
};

export const unmount = () => {
  if (events === limit) return;
  props = null;
  run(render);
};

/** After each event the screen shows what the stores have. */
export const isCurrent = () => {
  const text = show(root.container as any);
  if (props === null) return text === '';
  const {store, field} = props;
  return text === `<i ${stores[store][field]}></i><i ${stores[store].x}></i>`;
};

/** Two components listen to the store on the screen, and none to the other. */
export const subscribesOnce = () =>
  (['a', 'b'] as const).every(
    name => stores[name].listeners.size === (props?.store === name ? 2 : 0),
  );

export const reportsNothing = () => root.errors.length === 0;

/** On a server there is nothing to subscribe to. */
export const readsOnServer = (value: 0 | 1) => {
  const fail = () => {
    throw new Error('It subscribes');
  };
  if (server(fail, () => value) !== value) throw new Error('It reads something else');
};
