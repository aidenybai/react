// @mutant react-refresh/src/ReactFreshRuntime.js :: if (computeFullKey(prevSignature) !== computeFullKey(nextSignature)) { => if (false) {
// @mutant react-refresh/src/ReactFreshRuntime.js :: } else if (!wasMounted && !isMounted) { => } else if (false) {
// @mutant react-reconciler/src/ReactFiberHotReloading.js :: if (staleFamilies.has(family)) { => if (staleFamilies.has(family) && !updatedFamilies.has(family)) {
import {check} from '../../src/World.ts';
import {createRoot, flushSync, React, Reconciler, world} from '../../src/devtools-react.ts';
import * as ReactRefresh from '../../.source/devtools/packages/react-refresh/src/ReactFreshRuntime.js';

type Hooks = 'x' | 'y';
interface Version {
  readonly number: number;
  readonly hooks: Hooks;
  readonly throws: boolean;
}

const edits = 2;
const clicks = 1;
/** React numbers its tasks, so without a bound the states never end. */
const renders = 1;

(ReactRefresh as any).injectIntoGlobalHook(globalThis);
(Reconciler as any).injectIntoDevTools();

let click: () => void = () => {};
const define = ({number, hooks, throws}: Version) => {
  // Without a name and with an error that has no stack, because tla-ts can't read
  // `Error.stack`, and React makes the component stack of an error from it.
  const [Counter] = [
    () => {
      if (throws) throw 'a typo';
      const [count, setCount] = React.useState(0) as [number, (count: number) => void];
      click = () => setCount(count + 1);
      return React.createElement('p', {value: `${number}:${count}`});
    },
  ];
  (ReactRefresh as any).setSignature(Counter, hooks);
  (ReactRefresh as any).register(Counter, 'Counter');
  return Counter;
};

const first: Version = {number: 0, hooks: 'x', throws: false};
/** The page keeps the element of the first version, as a module that didn't change does. */
const element = React.createElement(define(first));
/** A second root without the component, which no edit may touch. */
let otherClick: () => void = () => {};
const Other = () => {
  const [count, setCount] = React.useState(0) as [number, (count: number) => void];
  otherClick = () => setCount(count + 1);
  return React.createElement('i', {value: count});
};

const root = createRoot();
const other = createRoot();
flushSync(() => {
  root.render(element);
  other.render(React.createElement(Other));
});
world.settle();
flushSync(() => otherClick());
world.settle();

let current = first;
let pending: Array<Version> = [];
let wanted = true;
let rendered = 0;

/** An edit does nothing before the refresh, so the user does something before the second one or after. */
const isBetween = () => pending.length < edits;

const getShown = (): string | null => root.container.children[0]?.value ?? null;
const getCount = () => Number(getShown()?.split(':')[1] ?? 0);

export const edit = (hooks: Hooks, throws: boolean) => {
  const {number} = pending.at(-1) ?? current;
  // What a component that throws does with Hooks matters only to the next edit.
  if (number === edits || (throws && hooks === 'y' && number === edits - 1)) return;
  const version = {number: number + 1, hooks, throws};
  define(version);
  pending.push(version);
};

export const refresh = () => {
  if (pending.length === 0) return;
  (ReactRefresh as any).performReactRefresh();
  world.settle();
  current = pending.at(-1)!;
  pending = [];
};

export const increment = () => {
  if (getShown() === null || getCount() === clicks || !isBetween()) return;
  flushSync(() => click());
  world.settle();
};

export const remove = () => {
  if (!wanted || !isBetween()) return;
  wanted = false;
  flushSync(() => root.render(null));
  world.settle();
};

export const render = () => {
  if (getShown() !== null || rendered === renders || !isBetween()) return;
  rendered++;
  wanted = true;
  flushSync(() => root.render(element));
  world.settle();
};

/** The screen has the code of the last refresh, also for an element from before it. */
export const showsTheCode = () => {
  const shown = getShown();
  return shown === null || shown.startsWith(`${current.number}:`);
};

export const leavesOthersAlone = () => other.container.children[0].value === 1;

/** Which roots are on the screen is known to the runtime. */
export const countsRoots = () =>
  (ReactRefresh as any)._getMountedRootCount() === (getShown() === null ? 1 : 2);

export const doesNothingWithoutEdits = (times: 1 | 2) => {
  if (pending.length > 0) return;
  for (let time = 0; time < times; time++)
    check((ReactRefresh as any).performReactRefresh() === null, 'a refresh without an edit');
};

/** @refines ./Refresh.tla */
export const refinesRefresh = () => ({
  current: {...current},
  pending: pending.map(version => ({...version})),
  wanted,
  root: getShown() !== null ? 'alive' : wanted ? 'failed' : 'none',
  count: getCount(),
});
