// @mutant react-devtools-shared/src/devtools/views/Components/TreeContext.js :: searchIndex = searchIndex === null ? 0 : searchIndex; => searchIndex = 0;
// @mutant react-devtools-shared/src/devtools/views/Components/TreeContext.js :: searchIndex + 1 < numPrevSearchResults ? searchIndex + 1 : 0; => searchIndex + 1;
// @mutant react-devtools-shared/src/devtools/views/Components/TreeContext.js :: searchIndex = searchResults.length - 1; => searchIndex = 0;
import {world} from '../../src/World.ts';
import {
  addRoot,
  createStore,
  mount as send,
  openTree,
  showRows,
  unmount as sendRemoval,
} from '../../src/devtools-tree.ts';

type Child = 3 | 4 | 5;
type Text = 'I' | 'It';

const ROOT = 1;
const APP = 2;
const names: Record<Child, string> = {3: 'Item', 4: 'Ion', 5: 'Item'};

/** The rows that each text finds. */
const found: Record<Text | '', ReadonlyArray<Child>> = {'': [], I: [3, 4, 5], It: [3, 5]};

const store = createStore();
addRoot(store, ROOT);
send(store, ROOT, ROOT, {id: APP, name: 'App'});
const tree = openTree(store);
let used: Array<Child> = [];
/**
 * React numbers its tasks, so without a bound the states never end. The components
 * that mount in order before anything else don't count, so that a search can start
 * with several results.
 */
const limit = 3;
let steps = 0;
const canStep = () => steps < limit && ++steps > 0;

/** At the end only: see repros/bugs/devtools-search-new-match.ts. */
export const mount = (child: Child) => {
  const isFirst = steps === 0 && child === used.length + 3;
  if (used.includes(child) || !(isFirst || canStep())) return;
  used = [...used, child].sort();
  send(store, ROOT, APP, {id: child, name: names[child]});
  world.settle();
};

export const unmount = (child: Child) => {
  if (!store.containsElement(child) || !canStep()) return;
  sendRemoval(store, ROOT, child);
  world.settle();
};

export const type = (text: Text) => {
  if (tree.getState().searchText !== text && canStep())
    tree.dispatch({type: 'SET_SEARCH_TEXT', payload: text});
};

export const clear = () => {
  if (tree.getState().searchText !== '' && canStep())
    tree.dispatch({type: 'SET_SEARCH_TEXT', payload: ''});
};

const go = (type: string) => {
  if (tree.getState().searchResults.length > 0 && canStep()) tree.dispatch({type});
};
export const goToNext = () => go('GO_TO_NEXT_SEARCH_RESULT');
export const goToPrevious = () => go('GO_TO_PREVIOUS_SEARCH_RESULT');

export const goTo = (index: 0 | 1 | 2) => {
  if (index < tree.getState().searchResults.length && canStep())
    tree.dispatch({type: 'GO_TO_SEARCH_RESULT', payload: index});
};

export const select = (id: 2 | Child) => {
  if (store.containsElement(id) && canStep())
    tree.dispatch({type: 'SELECT_ELEMENT_BY_ID', payload: id});
};

/** The row that the view highlights is the row of the selected component. */
export const highlightsSelected = () => {
  const {inspectedElementID, inspectedElementIndex, numElements} = tree.getState();
  return (
    numElements === showRows(store).length &&
    (inspectedElementID === null
      ? inspectedElementIndex === null
      : showRows(store)[inspectedElementIndex] === inspectedElementID)
  );
};

export const neverThrows = () => tree.errors.length === 0;

/** @refines ./Search.tla */
export const refinesSearch = () => {
  const {searchText, searchResults, searchIndex, inspectedElementID} = tree.getState();
  return {
    rows: showRows(store),
    used: new Set(used),
    searching: searchText !== '',
    text: new Set(found[searchText as Text | '']),
    results: [...searchResults],
    index: searchIndex === null ? 0 : searchIndex + 1,
    selected: inspectedElementID ?? 0,
  };
};
