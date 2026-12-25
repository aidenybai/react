// @mutant react-reconciler/src/ReactFiberHooks.js :: ? !isHiddenUpdateInRender(updateLane) => ? false
// @mutant react-reconciler/src/ReactFiberLane.js :: update.lane &= ~OffscreenLane; => update.lane |= OffscreenLane;
/**
 * `<Activity mode="hidden">`: "React will visually hide its children, destroy
 * their Effects, and re-render them in response to new props at a lower
 * priority. When the boundary becomes visible again, React will reveal the
 * children with their previous state restored, and re-create their Effects."
 */
import {createRoot, dispatch, flushSync, React, world} from '../../src/reconciler.ts';

type Mode = 'visible' | 'hidden';

const limit = 2;
let events = 0;
let wanted = {mode: 'hidden' as Mode, count: 0};
/** The clicks that added one while the panel was hidden. */
let addedInHiding = 0;
/** The effects that are set up, by kind. */
let active: Array<string> = [];
let problem: string | null = null;
let setMode: (mode: Mode) => void = () => {};
// One event updates both, so the user never sees one without the other.
const add = () => {
  setters.inside((count: number) => count + 1);
  setters.outside((count: number) => count + 1);
};

const setUp = (kind: string) => () => {
  if (active.includes(kind)) problem = `two of ${kind}`;
  active = [...active, kind].sort();
  return () => {
    if (!active.includes(kind)) problem = `no ${kind}`;
    active = active.filter(other => other !== kind);
  };
};
const Mirror = ({name}: {name: string}) => {
  const [count, setCount] = React.useState(0);
  setters[name] = setCount;
  return React.createElement('i', {value: count});
};
const setters: Record<string, (update: (count: number) => number) => void> = {};
const Panel = () => {
  React.useLayoutEffect(setUp('layout'), []);
  React.useEffect(setUp('passive'), []);
  return React.createElement('p', null, React.createElement(Mirror, {name: 'inside'}));
};
const App = () => {
  const [mode, set] = React.useState('visible' as Mode);
  setMode = set;
  return [
    React.createElement(Mirror, {key: 'o', name: 'outside'}),
    React.createElement(React.Activity, {key: 'a', mode}, React.createElement(Panel, null)),
  ];
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));
flushSync(() => setMode('hidden'));

const send = (how: 'click' | 'transition', change: () => void) => {
  dispatch(how === 'click' ? 'discrete' : 'default', () =>
    how === 'transition' ? React.startTransition(change) : change(),
  );
};

export const toggle = (how: 'click' | 'transition') => {
  if (events === limit) return;
  events++;
  const mode = wanted.mode === 'visible' ? 'hidden' : 'visible';
  wanted = {...wanted, mode};
  send(how, () => setMode(mode));
};

export const addOne = (how: 'click' | 'transition') => {
  if (events === limit) return;
  events++;
  wanted = {...wanted, count: wanted.count + 1};
  if (how === 'click' && panel().isHidden) addedInHiding++;
  send(how, () => add());
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 7) => {
  world.runTask(0, reads);
};

const panel = () => {
  const [outside, {hidden, children}] = root.container.children;
  return {isHidden: hidden === true, counts: [outside.value, children[0].value] as Array<number>};
};

export const neverShowsHalfABatch = () => {
  const {isHidden, counts} = panel();
  return isHidden || counts[0] === counts[1];
};

export const effectsRunOnce = () => problem === null;

/** A panel that the user sees has its layout effects, and a hidden one has none. */
export const hidesEffects = () => active.includes('layout') !== panel().isHidden;

export const passiveEffectsCatchUp = () =>
  !world.idle || active.includes('passive') !== panel().isHidden;

/** React reveals the panel with what the user changed while it was hidden. */
export const revealsTheChanges = () => panel().isHidden || panel().counts[1] >= addedInHiding;

export const keepsTheState = () =>
  !world.idle || panel().counts.every((count: number) => count === wanted.count);

/** @alwaysEventually */
export const finishes = () => world.idle && panel().isHidden === (wanted.mode === 'hidden');

/** @refines ./HiddenTree.tla */
export const refinesHiddenTree = () => ({
  added: wanted.count,
  outside: panel().counts[0],
  inside: panel().counts[1],
  hidden: panel().isHidden,
  layout: active.includes('layout'),
});
