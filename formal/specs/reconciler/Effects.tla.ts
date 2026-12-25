// @mutant react-reconciler/src/ReactFiberWorkLoop.js :: commitPassiveUnmountEffects(root.current); => (root.current);
// @mutant react-reconciler/src/ReactFiberHooks.js :: const prevDeps = prevEffect.deps; => const prevDeps = nextDeps;
/**
 * "When your component commits, React will run your setup function. After every
 * commit with changed dependencies, React will first run the cleanup function
 * with the old values, and then run your setup function with the new values.
 * After your component is removed from the DOM, React will run your cleanup."
 */
import {createRoot, dispatch, flushSync, React, world} from '../../src/reconciler.ts';

const limit = 2;
let updates = 0;
/** The effects that are set up, by kind and dependency. */
let active: Array<string> = [];
let problem: string | null = null;
/** The effect of each kind that was cleaned up last since the mount. */
let cleaned: Array<string> = [];
/** What the last commit has, and what the effect event read last. */
let committed: {dep: number; prop: number} | null = null;
let wanted = {dep: 0, prop: 0, isMounted: true};
/** The dependencies that updates asked for so far, -1 for no component. */
let asked: Array<number> = [0];
let set: (state: typeof wanted) => void = () => {};

const setUp = (kind: 'layout' | 'passive', dep: number, readLatest: () => number) => {
  if (active.some(effect => effect.startsWith(kind))) problem = `two of ${kind}: ${active}`;
  if (kind === 'passive' && !active.includes(`layout ${dep}`)) problem = `${kind} before layout`;
  // "Effect Events always see the latest values from render."
  if (committed === null || readLatest() !== committed.prop) problem = `${kind} read an old prop`;
  if (cleaned.includes(`${kind} ${dep}`)) problem = `${kind} ran again for the same dependency`;
  active = [...active, `${kind} ${dep}`].sort();
  return () => {
    if (!active.includes(`${kind} ${dep}`)) problem = `no ${kind} ${dep} to clean up`;
    active = active.filter(effect => effect !== `${kind} ${dep}`);
    cleaned = [...cleaned.filter(effect => !effect.startsWith(kind)), `${kind} ${dep}`].sort();
  };
};

const Child = ({dep, prop}: {dep: number; prop: number}) => {
  const readLatest = React.useEffectEvent(() => prop);
  React.useInsertionEffect(() => {
    committed = {dep, prop};
    return () => {
      committed = null;
    };
  });
  React.useInsertionEffect(() => {
    cleaned = [];
  }, []);
  React.useLayoutEffect(() => setUp('layout', dep, readLatest), [dep]);
  React.useEffect(() => setUp('passive', dep, readLatest), [dep]);
  return React.createElement('p', {value: `${dep}/${prop}`});
};
const App = () => {
  const [state, setState] = React.useState(wanted);
  set = setState;
  return state.isMounted ? React.createElement(Child, {dep: state.dep, prop: state.prop}) : null;
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));

export const update = (
  what: 'dep' | 'prop' | 'mount',
  how: 'flushSync' | 'click' | 'transition',
) => {
  if (updates === limit) return;
  updates++;
  wanted = {
    dep: what === 'dep' ? wanted.dep + 1 : wanted.dep,
    prop: what === 'prop' ? wanted.prop + 1 : wanted.prop,
    isMounted: what === 'mount' ? !wanted.isMounted : wanted.isMounted,
  };
  const dep = wanted.isMounted ? wanted.dep : -1;
  if (!asked.includes(dep)) asked = [...asked, dep].sort();
  dispatch(how === 'click' ? 'discrete' : 'default', () => {
    if (how === 'flushSync') flushSync(() => set(wanted));
    else if (how === 'transition') React.startTransition(() => set(wanted));
    else set(wanted);
  });
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 5 | 6) => {
  world.runTask(0, reads);
};

export const cleansUpFirst = () => problem === null;

const screen = () => (root.container.children[0]?.value as string | undefined) ?? null;

/** Layout effects are those of the screen at all times. */
export const layoutIsInStep = () => {
  const layout = active.filter(effect => effect.startsWith('layout'));
  const value = screen();
  return value === null ? layout.length === 0 : layout.join() === `layout ${value.split('/')[0]}`;
};

/** Passive effects catch up when React has no work left. */
export const passiveCatchesUp = () => {
  const value = screen();
  return (
    !world.idle ||
    active.filter(effect => effect.startsWith('passive')).join() ===
      (value === null ? '' : `passive ${value.split('/')[0]}`)
  );
};

/** @alwaysEventually */
export const finishes = () =>
  world.idle && screen() === (wanted.isMounted ? `${wanted.dep}/${wanted.prop}` : null);

const depsOf = (kind: 'layout' | 'passive') =>
  new Set(
    active.filter(effect => effect.startsWith(kind)).map(effect => Number(effect.split(' ')[1])),
  );

/** @refines ./Effects.tla */
export const refinesEffects = () => {
  const value = screen();
  return {
    asked: new Set(asked.map(dep => new Set(dep === -1 ? [] : [dep]))),
    screen: new Set(value === null ? [] : [Number(value.split('/')[0])]),
    layout: depsOf('layout'),
    passive: depsOf('passive'),
  };
};
