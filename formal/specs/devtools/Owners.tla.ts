// @mutant react-devtools-shared/src/devtools/views/Components/OwnersListContext.js :: ownersList.owners === null => ownersList.owners !== null
// @mutant react-devtools-shared/src/devtools/views/Components/OwnersListContext.js :: }, [bridge, ownerID, store]); => }, [bridge, store]);
import {createRoot, flushSync, provide, React, world} from '../../src/devtools-react.ts';
import {addRoot, createStore, mount, unmount} from '../../src/devtools-store.ts';
import {
  BridgeContext,
  StoreContext,
} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/context.js';
import {
  TreeDispatcherContext,
  TreeStateContext,
} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/Components/TreeContext.js';
import {
  OwnersListContext,
  OwnersListContextController,
  useChangeOwnerAction,
} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/Components/OwnersListContext.js';
import EventEmitter from '../../.source/devtools/packages/react-devtools-shared/src/events.js';

type Owner = 2 | 3 | 4;

const PAGE = 1;
/** App shows Panel, which shows Button. The backend names the owners of each. */
const owners: Record<Owner, string> = {2: 'App', 3: 'App Panel', 4: 'App Panel Button'};
const store = createStore();
addRoot(store, PAGE);
mount(store, PAGE, PAGE, {id: 2, name: 'App', children: [{id: 3, name: 'Panel', owner: 2}]});
mount(store, PAGE, 3, {id: 4, name: 'Button', owner: 3});

let requests: Array<Owner> = [];
const bridge = new (EventEmitter as any)();
bridge.send = (_event: string, {id}: {id: Owner}) => {
  requests.push(id);
};

let ownerID: Owner | null = null;
let changeOwner: (id: Owner) => void;
let shown = '';
const List = () => {
  const read = React.useContext(OwnersListContext as any) as any;
  const list = ownerID === null ? [] : read(ownerID) ?? ['gone'];
  return React.createElement('p', {
    value: list.map((owner: any) => owner.displayName ?? owner).join(' '),
  });
};
const Reader = () => {
  changeOwner = useChangeOwnerAction() as any;
  return null;
};
const h = React.createElement as any;
const root = createRoot();
/** React waits for a promise of its own, and holds back what comes shortly after a fallback. */
const settle = async () => {
  for (let job = 0; job < 4; job++) await null;
  world.advance(300);
  world.settle();
  [shown] = root.container.children
    .filter((child: any) => !child.hidden)
    .map((child: any) => child.value);
};
const render = async () => {
  flushSync(() =>
    root.render(
      provide(
        [
          [BridgeContext, bridge],
          [StoreContext, store],
          [TreeStateContext, {ownerID}],
          [TreeDispatcherContext, ({payload}: {payload: Owner}) => (ownerID = payload)],
        ],
        h(
          OwnersListContextController,
          null,
          h(Reader),
          h(React.Suspense, {fallback: h('p', {value: 'waits'})}, h(List)),
        ),
      ),
    ),
  );
  await settle();
};
await render();

/** React numbers its tasks, so without a bound the states never end. */
const limit = 3;
let steps = 0;
const canStep = () => steps < limit && ++steps > 0;
const answered = new Set<Owner>();

/** The user goes to an owner in the list. */
export const goTo = async (owner: Owner) => {
  if (ownerID === null || !answered.has(ownerID) || owner >= ownerID || !canStep()) return;
  changeOwner(owner);
  await render();
};
/** The user picks a component in the tree, or leaves the list. */
export const select = async (owner: Owner | null) => {
  if (ownerID === owner || (owner !== null && !store.containsElement(owner)) || !canStep()) return;
  ownerID = owner;
  await render();
};

export const answer = async () => {
  const id = requests[0];
  if (id === undefined) return;
  requests = requests.slice(1);
  const names = owners[id].split(' ');
  if (store.containsElement(id)) answered.add(id);
  bridge.emit('ownersList', {
    id,
    owners: store.containsElement(id)
      ? names.map((displayName, index) => ({id: index + 2, displayName, key: null, type: 5}))
      : null,
  });
  await settle();
};

/** The tree leaves the list when its component is gone, so another one is selected here. */
export const removeButton = async () => {
  if (ownerID === 4 || !store.containsElement(4) || !canStep()) return;
  unmount(store, PAGE, 4);
  await settle();
};

/** The list waits for the backend at most, and for each component only once. */
export const showsOwners = () => {
  if (ownerID === null) return shown === '';
  return answered.has(ownerID)
    ? shown === owners[ownerID]
    : shown === 'waits' && requests.includes(ownerID);
};

export const neverThrows = () => root.errors.length === 0;
