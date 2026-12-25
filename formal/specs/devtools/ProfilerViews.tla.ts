// @mutant react-devtools-shared/src/devtools/views/Profiler/ProfilerContext.js :: rootID === null || !dataForRoots.has(rootID) => rootID === null
// @mutant react-devtools-shared/src/devtools/views/Profiler/ProfilerContext.js :: const match = searchResults[index]; => const match = searchResults[0];
// @mutant react-devtools-shared/src/devtools/views/Profiler/ProfilerContext.js :: return current <= 0 ? count - 1 : current - 1; => return Math.max(current - 1, 0);
import {createRoot, flushSync, provide, React, world} from '../../src/devtools-react.ts';
import {createStore} from '../../src/devtools-store.ts';
import {installEvents} from '../../src/devtools-events.ts';
import {StoreContext} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/context.js';
import {
  TreeDispatcherContext,
  TreeStateContext,
} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/Components/TreeContext.js';
import {
  ProfilerContext,
  ProfilerContextController,
} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/Profiler/ProfilerContext.js';

type Name = 'Item' | 'Icon';
type Text = 'I' | 'Item' | 'x';
type Profile = 'both' | 'second' | 'none';

installEvents();

/** The components that each commit shows, by their ids. All commits of a root have the ids of the first. */
const roots: Record<number, ReadonlyArray<ReadonlyArray<number>>> = {
  1: [
    [11, 12, 13],
    [11, 13],
  ],
  2: [[21]],
};
const names: Record<number, Name> = {11: 'Item', 12: 'Icon', 13: 'Item', 21: 'Icon'};
const profiles: Record<Profile, ReadonlyArray<number>> = {both: [1, 2], second: [2], none: []};

const createData = (rootID: number) => {
  const [first] = roots[rootID];
  const node = {hocDisplayNames: null, key: null, compiledWithForget: false};
  return {
    rootID,
    displayName: 'App',
    commitData: roots[rootID].map(() => ({duration: 1})),
    initialTreeBaseDurations: new Map(),
    operations: roots[rootID].map((ids, index) => {
      const removed = index === 0 ? [] : roots[rootID][index - 1].filter(id => !ids.includes(id));
      return [1, rootID, 0, ...(removed.length === 0 ? [] : [2, removed.length, ...removed])];
    }),
    snapshots: new Map<number, unknown>([
      [rootID, {...node, id: rootID, children: first, displayName: null, type: 11}],
      ...first.map(
        id => [id, {...node, id, children: [], displayName: names[id], type: 5}] as const,
      ),
    ]),
  };
};

const store = createStore();
const {profilerStore} = store;
let state: any;
const Reader = () => {
  state = React.useContext(ProfilerContext as any);
  return null;
};
const h = React.createElement as any;
const root = createRoot();
root.render(
  provide(
    [
      [StoreContext, store],
      [TreeStateContext, {inspectedElementID: null}],
      [TreeDispatcherContext, () => {}],
    ],
    h(ProfilerContextController, null, h(Reader)),
  ),
);
world.settle();

/** React numbers its tasks, so without a bound the states never end. */
const limit = 4;
let steps = 0;
const canStep = () => steps < limit && ++steps > 0;
const run = (change: () => void) => {
  flushSync(change);
  world.settle();
};

let profile: Profile = 'none';
/** The result that the user went to last, from 0, and the component that they clicked since. */
let result = 0;
let clicked: number | null = null;

const getCommit = (): ReadonlyArray<number> =>
  profile === 'none' ? [] : roots[state.rootID][state.selectedCommitIndex];
const getResults = () =>
  state.searchText === '' ? [] : getCommit().filter(id => names[id].includes(state.searchText));

/** With a search only from the first commit: see repros/bugs/devtools-profiler-search-root.ts. */
const canLeave = () => state.searchText === '' || (state.selectedCommitIndex ?? 0) === 0;

/** Another profile clears nothing: see repros/bugs/devtools-profiler-import-selection.ts. */
export const load = (next: Profile) => {
  if (next === profile || state.selectedFiberID !== null || !canLeave() || !canStep()) return;
  profile = next;
  result = 0;
  run(() => {
    profilerStore.profilingData =
      next === 'none'
        ? null
        : {imported: true, dataForRoots: new Map(profiles[next].map(id => [id, createData(id)]))};
  });
};

export const showRoot = (rootID: 1 | 2) => {
  if (!profiles[profile].includes(rootID) || rootID === state.rootID) return;
  if (result > 0 || !canLeave() || !canStep()) return;
  run(() => state.setRootID(rootID));
  clicked = null;
};

/** At the first result: see repros/bugs/devtools-profiler-search-number.ts. */
export const showNextCommit = () => {
  if (getCommit().length === 0 || result > 0 || !canStep()) return;
  const before = state.selectedCommitIndex;
  run(() => state.selectNextCommitIndex());
  if (state.selectedCommitIndex !== before) clicked = state.searchText === '' ? clicked : null;
};

export const search = (text: Text) => {
  if (profile === 'none' || text === state.searchText || !canStep()) return;
  result = 0;
  clicked = null;
  run(() => state.setSearchText(text));
};

export const stopSearch = () => {
  if (state.searchText === '' || !canStep()) return;
  clicked = state.selectedFiberID;
  result = 0;
  run(() => state.hideSearchInput());
};

const goTo = (index: number, move: () => void) => {
  const {length} = getResults();
  if (length === 0 || !canStep()) return;
  if ((index + length) % length !== result) clicked = null;
  result = (index + length) % length;
  run(move);
};
export const showNext = () => goTo(result + 1, () => state.goToNextSearchResult());
export const showPrevious = () => goTo(result - 1, () => state.goToPreviousSearchResult());

export const click = (index: 0 | 1 | 2) => {
  const id = getCommit()[index];
  if (id === undefined || !canStep()) return;
  clicked = id;
  run(() => state.selectFiber(id, names[id]));
};

/** The root and the commit are those of the profile. */
export const showsProfile = () =>
  profile === 'none'
    ? state.selectedCommitIndex === null
    : profiles[profile].includes(state.rootID) && getCommit() !== undefined;

export const findsComponents = () =>
  state.searchResults.map((item: any) => `${item.id} ${item.name}`).join() ===
  getResults()
    .map(id => `${id} ${names[id]}`)
    .join();

/** The user sees what they clicked, or the result that they went to. */
export const selectsComponents = () => {
  const id = clicked ?? getResults()[result] ?? null;
  return (
    state.selectedFiberID === id && state.selectedFiberName === (id === null ? null : names[id])
  );
};

export const neverThrows = () => root.errors.length === 0;
