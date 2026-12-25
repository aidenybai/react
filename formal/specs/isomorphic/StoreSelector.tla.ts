// @mutant use-sync-external-store/src/useSyncExternalStoreWithSelector.js :: if (is(prevSnapshot, nextSnapshot)) { => if (hasMemo) {
// @mutant use-sync-external-store/src/useSyncExternalStoreWithSelector.js :: }, [getSnapshot, getServerSnapshot, selector, isEqual]); => }, [getSnapshot, getServerSnapshot, isEqual]);
// @mutant use-sync-external-store/src/useSyncExternalStoreWithSelector.js :: if (isEqual !== undefined && isEqual(prevSelection, nextSelection)) { => if (false) {
// @mutant use-sync-external-store/src/useSyncExternalStoreWithSelector.js :: if (isEqual(currentSelection, nextSelection)) { => if (false) {
import {React, createRoot, show, world} from '../../src/client.ts';
import {useSyncExternalStoreWithSelector} from '../../.source/client/packages/use-sync-external-store/src/useSyncExternalStoreWithSelector.js';

type Field = 'x' | 'y';
type Reads = 5 | 8;
/** A selector, or another function that selects the same. */
type Shown = 'x' | 'other x' | 'y';
interface Selection {
  readonly field: Field;
  /** Half of the writes to `y` don't change it. */
  readonly value: number;
}

const limit = 2;
let events = 0;
world.yields = 1;
let state = {x: 0, y: 0};
/** History: every state that the store had. */
const states = [state];
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const getState = () => state;
/** Each call makes another object, as many selectors do. */
const makeSelector = (field: Field) => (from: typeof state) => ({
  field,
  value: field === 'x' ? from.x : Math.floor(from.y / 2),
});
const selectors = {x: [makeSelector('x'), makeSelector('x')], y: [makeSelector('y')]};
const isEqual = (a: Selection, b: Selection) => a.field === b.field && a.value === b.value;

/** The selections that were committed, to see that equal ones stay the same object. */
let committed: Selection | null = null;
let changesReference = false;
const Reader = ({field, version, isFirst}: {field: Field; version: number; isFirst: boolean}) => {
  const selector = selectors[field][version % selectors[field].length] as any;
  const selection: Selection = useSyncExternalStoreWithSelector(
    subscribe,
    getState,
    null,
    selector,
    isEqual,
  ) as any;
  React.useLayoutEffect(() => {
    if (!isFirst) return;
    if (committed !== null && committed !== selection && isEqual(committed, selection)) {
      changesReference = true;
    }
    committed = selection;
  });
  return React.createElement('i', {value: `${selection.field}${selection.value}`});
};

const root = createRoot();
let props: {field: Field; version: number} = {field: 'x', version: 0};
const render = () => {
  root.render(
    React.createElement(
      React.Fragment,
      null,
      React.createElement(Reader, {key: 1, isFirst: true, ...props} as any),
      React.createElement(Reader, {key: 2, isFirst: false, field: 'x', version: 0} as any),
    ),
  );
};
render();
world.settle();

export const write = (field: Field) => {
  if (events === limit) return;
  events++;
  world.event(() => {
    state = {...state, [field]: state[field] + 1};
    states.push(state);
    for (const listener of [...listeners]) listener();
  });
};

export const display = (shown: Shown, isTransition: boolean) => {
  if (events === limit) return;
  events++;
  props = shown === 'y' ? {field: 'y', version: 0} : {field: 'x', version: shown === 'x' ? 0 : 1};
  world.event(() => (isTransition ? React.startTransition(render) : render()));
};

/** @fair */
export const task = () => {
  world.runTask();
};

export const yieldingTask = (reads: Reads) => {
  world.runTask(0, reads);
};

const text = () => show(root.container as any);
const expected = (field: Field, from: typeof state) =>
  `<i ${field}${selectors[field][0](from).value}></i><i x${from.x}></i>`;

/** Both components show the same state of the store, also while React renders in steps. */
export const showsOneSnapshot = () => {
  const shown = text();
  return (
    shown === '' ||
    states.some(from => shown === expected('x', from) || shown === expected('y', from))
  );
};

/** An equal selection is the object of the last commit, also from another selector. */
export const keepsEqualSelections = () => !changesReference;

/** @alwaysEventually */
export const settles = () =>
  world.idle && listeners.size === 2 && text() === expected(props.field, state);

export const reportsNothing = () => root.errors.length === 0;
