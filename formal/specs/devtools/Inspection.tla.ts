// @mutant react-devtools-shared/src/backend/fiber/renderer.js :: hasElementUpdatedSinceLastInspected = false; => void 0;
// @mutant react-devtools-shared/src/backend/fiber/renderer.js :: currentlyInspectedPaths = {}; => void 0;
// @mutant react-devtools-shared/src/inspectedElementMutableSource.js :: const forceFullData = !inspectedElementCache.has(id); => const forceFullData = false;
import {
  connect,
  createRoot,
  flushSync,
  install,
  React,
  Reconciler,
  wires,
  world,
} from '../../src/devtools.ts';
import {inspectElement} from '../../.source/devtools/packages/react-devtools-shared/src/inspectedElementMutableSource.js';

type Name = 'Box' | 'main';
type Path = 'none' | 'deep';
const names = ['Box', 'main'] as const;
const limitOfAsks = 3;

const hook = install();
const inject = hook.inject;
/** Without a dispatcher DevTools doesn't look for the source of a component in the stack of an error. */
hook.inject = (renderer: any) => {
  const own = {...renderer};
  const id = inject(own);
  own.currentDispatcherRef = undefined;
  return id;
};
(Reconciler as any).injectIntoDevTools();

class Box extends (React.Component as any) {
  render() {
    return null;
  }
}
/** What each element shows. The number is at the top, and below what the backend sends at first. */
const versions: Record<Name, number> = {Box: 0, main: 0};
const createProps = (key: Name) => ({
  key,
  version: versions[key],
  a: {b: {c: {d: versions[key]}}},
});
const createElement = React.createElement as any;
// Created outside of a component, so that no element has the stack of its owner.
const children: Record<Name, any> = {
  Box: createElement(Box, createProps('Box')),
  main: createElement('main', createProps('main')),
};
const root = createRoot();
const show = () => {
  flushSync(() => root.render([children.Box, children.main]));
  world.settle();
};
show();
const devtools = connect(hook);
devtools.settle();

const {store} = devtools;
const getElement = (name: Name) => {
  for (let index = 0; index < store.numElements; index++) {
    const element = store.getElementAtIndex(index);
    if (element.displayName === name) return element;
  }
  throw new Error(`no ${name}`);
};
const elements: Record<Name, any> = {Box: getElement('Box'), main: getElement('main')};

let hasChanged = false;
let asks = 0;
let panel: Name | 'nobody' = 'nobody';
/** For each answer on its way back: what must arrive. */
let answers: Array<{name: Name; deep: boolean; version: number; kept: boolean}> = [];
/** What the answers tell about the backend: the last element, whether it changed since, and its part. */
const backend = {recent: 'nobody' as Name | 'nobody', isStale: false, isKept: false};
/** What DevTools shows: the numbers of the element, and `-1` for one that isn't loaded. */
const shown: Record<Name, {version: number; deep: number}> = {
  Box: {version: -1, deep: -1},
  main: {version: -1, deep: -1},
};
/** What the last answer had to be. */
let last: {name: Name; deep: boolean; version: number} | null = null;
const errors: Array<string> = [];

/** The page changes one of the elements, once. */
export const commit = () => {
  if (hasChanged) return;
  hasChanged = true;
  versions.Box++;
  if (backend.recent === 'Box') backend.isStale = true;
  children.Box = createElement(Box, createProps('Box'));
  show();
};

/**
 * The panel asks for an element, or for a part of it that a user expands. It polls the selected
 * element, so it has asked for that one before a user can expand a part.
 */
export const ask = (name: Name, path: Path) => {
  if (asks === limitOfAsks) return;
  if (path === 'deep' && (panel !== name || shown[name].version === -1)) return;
  asks++;
  panel = name;
  const isDeep = path === 'deep';
  const rendererID = store.getRendererIDForElement(elements[name].id);
  (inspectElement as any)(
    devtools.frontendBridge,
    elements[name],
    isDeep ? ['props', 'a', 'b', 'c'] : null,
    rendererID,
  ).then(
    ([{props}]: any) => {
      shown[name] = {version: props.version, deep: props.a?.b?.c?.d ?? -1};
    },
    (error: Error) => {
      errors.push(error.message);
    },
  );
  world.runMicrotasks();
};

const getName = (id: number): Name => (id === elements.Box.id ? 'Box' : 'main');

/** @fair */
export const answer = () => {
  if (wires.toBackend.length === 0) return;
  const {id, path} = wires.toBackend[0].payload;
  const name = getName(id);
  devtools.deliverToBackend();
  const {type, value} = wires.toStore.at(-1)!.payload;
  if (type === 'full-data') backend.isKept = value.props.data.a.b.c !== undefined;
  if (type === 'hydrated-path') backend.isKept = true;
  backend.recent = name;
  backend.isStale = false;
  answers = [
    ...answers,
    {name, deep: path !== null, version: versions[name], kept: backend.isKept},
  ];
};

/** @fair */
export const receive = () => {
  if (wires.toStore.length === 0) return;
  const {event} = wires.toStore[0];
  devtools.deliver();
  if (event !== 'inspectedElement') return;
  last = answers[0];
  answers = answers.slice(1);
};

/** The panel shows what the page had when the backend answered, also if the answer is "no change". */
export const showsAnswer = () => last === null || shown[last.name].version === last.version;

/** A part that a user expanded is there, and as new as the rest. */
export const showsParts = () =>
  (last === null || !last.deep || shown[last.name].deep === last.version) &&
  names.every(name => shown[name].deep === -1 || shown[name].deep === shown[name].version);

export const neverFails = () => errors.length === 0;

/** @alwaysEventually */
export const arrives = () => wires.toBackend.length === 0 && wires.toStore.length === 0;

const types: Record<string, string> = {
  'no-change': 'same',
  'hydrated-path': 'part',
  'full-data': 'full',
};
/** @refines ./Inspection.tla */
export const refinesInspection = () => ({
  versions: {...versions},
  recent: backend.recent,
  stale: backend.isStale,
  kept: backend.isKept,
  questions: wires.toBackend.map(({payload: {id, path, forceFullData}}) => ({
    name: getName(id),
    deep: path !== null,
    force: forceFullData,
  })),
  answers: wires.toStore
    .filter(({event}) => event === 'inspectedElement')
    .map(({payload: {type}}, index) => ({
      ...answers[index],
      type: types[type],
    })),
  panel,
  shown: {Box: {...shown.Box}, main: {...shown.main}},
});
