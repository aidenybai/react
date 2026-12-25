// @mutant react-devtools-shared/src/devtools/views/Components/NativeStyleEditor/context.js :: if (rendererID !== null) { => if (rendererID === null) {
// @mutant react-devtools-shared/src/devtools/views/Components/NativeStyleEditor/context.js :: setCurrentStyleAndLayout(null); => void 0;
// @mutant react-devtools-shared/src/devtools/views/Components/NativeStyleEditor/context.js :: requestTimeoutId = setTimeout(sendRequest, 1000); => void 0;
import {createRoot, flushSync, provide, React, world} from '../../src/devtools-react.ts';
import {addRoot, createStore, mount, unmount} from '../../src/devtools-store.ts';
import {
  BridgeContext,
  StoreContext,
} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/context.js';
import {TreeStateContext} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/Components/TreeContext.js';
import {
  NativeStyleContext,
  NativeStyleContextController,
} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/Components/NativeStyleEditor/context.js';
import EventEmitter from '../../.source/devtools/packages/react-devtools-shared/src/events.js';

type View = 2 | 3;

const PAGE = 1;
const store = createStore();
addRoot(store, PAGE);
for (const id of [2, 3]) mount(store, PAGE, PAGE, {id, name: 'View'});

/** The version of the style of each view of the app, and what is on its way in both directions. */
const versions = {2: 0, 3: 0};
let requests: Array<View> = [];
let answers: Array<{id: View; style: {version: number}; layout: null}> = [];
const bridge = new (EventEmitter as any)();
bridge.send = (_event: string, {id}: {id: View}) => {
  requests.push(id);
};

/** The version in the last answer. It goes away when nothing is selected, but not with another view. */
let answered: number | null = null;
let selected: View | null = null;
let shown: any;
const Reader = () => {
  shown = React.useContext(NativeStyleContext as any);
  return null;
};
const h = React.createElement as any;
const root = createRoot();
const render = () => {
  flushSync(() =>
    root.render(
      provide(
        [
          [BridgeContext, bridge],
          [StoreContext, store],
          [TreeStateContext, {inspectedElementID: selected}],
        ],
        h(NativeStyleContextController, null, h(Reader)),
      ),
    ),
  );
  world.settle();
};
render();

/** React numbers its tasks, so without a bound the states never end. */
const limit = 5;
let steps = 0;
const canStep = () => steps < limit && ++steps > 0;

/** The user waits for what is on its way: an answer for the view before shows until the next one. */
export const select = (view: View | null) => {
  if (view === selected || (view !== null && !store.containsElement(view))) return;
  if (requests.length + answers.length > 0 || !canStep()) return;
  selected = view;
  if (view === null) answered = null;
  render();
};
export const changeStyle = (view: View) => {
  if (versions[view] === 0 && canStep()) versions[view]++;
};
export const measure = () => {
  const id = requests[0];
  if (id === undefined) return;
  requests = requests.slice(1);
  answers.push({id, style: {version: versions[id] + 10 * id}, layout: null});
};
export const answer = () => {
  if (answers.length === 0 || !canStep()) return;
  const [first, ...rest] = answers;
  answers = rest;
  answered = first.style.version;
  bridge.emit('NativeStyleEditor_styleAndLayout', first);
  world.settle();
};
export const tick = () => {
  world.runTimer();
  world.settle();
};
/** After an edit, the backend measures the view once more. */
export const edit = () => {
  if (selected === null || requests.length > 1 || !canStep()) return;
  requests.push(selected);
};
export const remove = () => {
  if (!store.containsElement(3) || selected === 3 || !canStep()) return;
  unmount(store, PAGE, 3);
};

/** The editor asks again and again while a view is selected, with one timer at most. */
export const keepsAsking = () =>
  selected === null
    ? world.timers.length === 0 && shown === null
    : world.timers.length === 1 ||
      requests.includes(selected) ||
      answers.some(({id}) => id === selected);

export const showsStyle = () => (shown?.style.version ?? null) === answered;

export const neverThrows = () => root.errors.length === 0;
