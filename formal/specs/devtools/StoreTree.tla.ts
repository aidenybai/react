// @mutant react-devtools-shared/src/devtools/store.js :: index += child.isCollapsed ? 1 : child.weight; => index += child.weight;
// @mutant react-devtools-shared/src/devtools/store.js :: isInsideCollapsedSubTree = true; => isInsideCollapsedSubTree = false;
// @mutant react-devtools-shared/src/devtools/store.js :: if (index <= currentWeight + childWeight) { => if (index < currentWeight + childWeight) {
import {
  addRoot,
  createStore,
  mount as send,
  reorder,
  showRows,
  unmount as sendRemoval,
} from '../../src/devtools-store.ts';

type Id = 1 | 2 | 3 | 4 | 5;
type Element = 2 | 3 | 4;

const store = createStore();
let mounts = 0;
addRoot(store, 1);
addRoot(store, 5);

const getRoot = (id: number): number => {
  const {parentID} = store.getElementByID(id);
  return parentID === 0 ? id : getRoot(parentID);
};

/** Ids are used once, so the model ends after three mounts and their removal. */
export const mount = (parent: Id, isCollapsed: boolean) => {
  if (mounts === 3 || !store.containsElement(parent)) return;
  const id = mounts + 2;
  mounts++;
  store.collapseNodesByDefault = isCollapsed;
  send(store, getRoot(parent), parent, {id, name: 'A'});
};

export const unmount = (id: Element) => {
  if (store.containsElement(id)) sendRemoval(store, getRoot(id), id);
};

export const reverse = (parent: Id) => {
  if (!store.containsElement(parent)) return;
  const {children} = store.getElementByID(parent);
  if (children.length > 1) reorder(store, getRoot(parent), parent, [...children].reverse());
};

/** A hidden component must stay as it is: see repros/bugs/devtools-collapse-hidden.ts. */
export const toggle = (id: Element, isCollapsed: boolean) => {
  if (!store.containsElement(id)) return;
  if (isCollapsed && store.isInsideCollapsedSubTree(id)) return;
  store.toggleIsCollapsed(id, isCollapsed);
};

export const countsRows = () => store.numElements === showRows(store).length;

export const findsRows = () =>
  showRows(store).every(
    (id, index) =>
      store.getElementIDAtIndex(index) === id && store.getIndexOfElementID(id) === index,
  );

/** Hidden components are found by id too, and know that they are hidden. */
export const knowsHidden = () => {
  const rows = showRows(store);
  return [2, 3, 4].every(
    id => !store.containsElement(id) || store.isInsideCollapsedSubTree(id) === !rows.includes(id),
  );
};

const showAll = () => {
  const all: Array<{id: number; depth: number}> = [];
  const add = (id: number) => {
    const {children, depth} = store.getElementByID(id);
    all.push({id, depth: depth + 1});
    children.forEach(add);
  };
  store.roots.forEach(add);
  return all;
};

/** @refines ./StoreTree.tla */
export const refinesStoreTree = () => ({
  all: showAll(),
  collapsed: new Set([2, 3, 4].filter(id => store._idToElement.get(id)?.isCollapsed)),
  rows: Array.from({length: store.numElements}, (_, index) => store.getElementIDAtIndex(index)),
});
