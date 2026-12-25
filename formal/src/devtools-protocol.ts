/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * A page and DevTools that open at some moment. The page changes, DevTools changes its
 * filters, and the messages between them arrive one by one. The specs of the
 * operations differ in their pages.
 */
import {
  connect,
  createRoot,
  type DevTools,
  flushSync,
  install,
  listPlaces,
  Reconciler,
  showFibers,
  showStore,
  showSuspenseFibers,
  showSuspenseStore,
  wires,
  world,
} from './devtools.ts';

/**
 * Shows `first`, and lets `commit` show the others. The filter hides elements of type
 * `hiddenType`. With `hasTypes`, a place tells the type of its element too.
 */
export const openPage = <Page extends string>(
  pages: Readonly<Record<Page, () => unknown>>,
  first: Page,
  hiddenType: number,
  limitOfCommits: number,
  hasTypes = false,
) => {
  const createFilters = (isHidden: boolean) =>
    isHidden ? [{type: 1, value: hiddenType, isEnabled: true}] : [];
  const hook = install(createFilters(false));
  (Reconciler as any).injectIntoDevTools();
  const root = createRoot();
  const show = (page: Page) => {
    flushSync(() => root.render(pages[page]()));
    world.settle();
  };
  show(first);

  const state = {
    page: first,
    devtools: null as DevTools | null,
    isFiltering: false,
    commits: 0,
    filters: 0,
    /** What each message that is on its way must change, from the fibers alone. */
    changes: [] as Array<{removed: Set<string>; added: Set<string>}>,
    shown: [] as ReadonlyArray<string>,
  };
  const getHidden = () => ({types: state.isFiltering ? [hiddenType] : [], names: []});
  const getPage = () => listPlaces(showFibers([root], getHidden(), hasTypes));
  const expectChange = (to: ReadonlyArray<string>) => {
    const from = state.shown;
    state.changes.push({
      removed: new Set(from.filter(place => !to.includes(place))),
      added: new Set(to.filter(place => !from.includes(place))),
    });
    state.shown = to;
  };
  // The first page is on the screen before DevTools opens.
  expectChange(getPage());

  const commit = (page: Page) => {
    if (state.commits === limitOfCommits) return;
    state.commits++;
    state.page = page;
    show(page);
    const next = getPage();
    if (state.shown.join() !== next.join()) expectChange(next);
  };

  return {
    commit: (page: Page) => {
      if (page !== state.page) commit(page);
    },
    /** Renders the same page again. */
    commitAgain: () => commit(state.page),
    open: () => {
      if (state.devtools !== null) return;
      state.devtools = connect(hook);
      world.runMicrotasks();
    },
    /** The store sends the filters, and the backend gets them later. */
    toggleFilter: () => {
      const {devtools} = state;
      if (devtools === null || state.filters === 1 || state.shown.length === 0) return;
      state.filters++;
      state.isFiltering = !state.isFiltering;
      devtools.store.componentFilters = createFilters(state.isFiltering);
      devtools.settleBackend();
      expectChange(getPage());
    },
    receive: () => {
      if (state.devtools === null || wires.toStore.length === 0) return;
      const {event} = wires.toStore[0];
      state.devtools.deliver();
      if (event === 'operations') state.changes.shift();
    },
    /** One message for each change of the tree or of the filters, and none for other commits. */
    sendsEachChange: (): boolean =>
      state.devtools === null ||
      wires.toStore.filter(({event}) => event === 'operations').length === state.changes.length,
    followsPage: (): boolean => {
      const {devtools, changes} = state;
      return (
        devtools === null ||
        changes.length > 0 ||
        (showStore(devtools.store, true) === showFibers([root], getHidden(), true) &&
          showSuspenseStore(devtools.store) === showSuspenseFibers([root], getHidden()))
      );
    },
    findsRows: (): boolean => {
      const store = state.devtools?.store;
      for (let index = 0; index < (store?.numElements ?? 0); index++)
        if (store.getIndexOfElementID(store.getElementIDAtIndex(index)) !== index) return false;
      return true;
    },
    arrives: (): boolean => wires.toStore.length === 0,
    /** The variables of specs/devtools/Operations.tla. */
    show: () => ({
      page: new Set(state.shown),
      wire: state.changes.map(({removed, added}) => ({
        removed: new Set(removed),
        added: new Set(added),
      })),
      store: new Set(
        state.devtools === null ? [] : listPlaces(showStore(state.devtools.store, hasTypes)),
      ),
      connected: state.devtools !== null,
    }),
  };
};
