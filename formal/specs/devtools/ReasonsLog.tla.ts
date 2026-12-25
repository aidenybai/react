// @mutant react-devtools-shared/src/backend/fiber/shared/DevToolsFiberChangeDetection.js :: if (prev[key] !== next[key]) { => if (next[key] === 1) {
// @mutant react-devtools-shared/src/backend/fiber/renderer.js :: commitProfilingMetadata.push( => commitProfilingMetadata.splice(0, 9,
import {
  connect,
  createRoot,
  flushSync,
  install,
  React,
  Reconciler,
  world,
} from '../../src/devtools.ts';

type Input = 'label' | 'theme' | 'first' | 'state';
type Component = 'App' | 'Counter' | 'Box';
type Bit = 0 | 1;

const hook = install();
(Reconciler as any).injectIntoDevTools();
const h = React.createElement as any;
const Theme = React.createContext(0);
/** The one of the first render: DevTools renders `Counter` too, with Hooks of its own. */
let setFirst: ((value: Bit) => void) | null = null;
let setOwn: (value: Bit) => void;
const Counter = (_props: any) => {
  const [, set] = React.useState(0) as [Bit, (value: Bit) => void];
  React.useContext(Theme);
  setFirst ??= set;
  return null;
};
class Box extends (React.Component as any) {
  static contextType = Theme;
  state = {width: 0};
  render() {
    setOwn = value => (this as any).setState({width: value});
    return null;
  }
}
const App = ({label, theme}: any) =>
  h(Theme.Provider, {value: theme}, h(Counter, {label}), h(Box, {label}));

const now: Record<Input, Bit> = {label: 0, theme: 0, first: 0, state: 0};
const root = createRoot();
const render = () => root.render(h(App, {label: now.label, theme: now.theme}));
const run = (change: () => void) => {
  flushSync(change);
  world.settle();
};
run(render);
const devtools = connect(hook);
devtools.settle();
const {store} = devtools;
store.recordChangeDescriptions = true;
const [fibers] = [...hook.rendererInterfaces.values()];

let phase: 'before' | 'during' | 'after' = 'before';
let began = {...now};
/** React numbers its tasks, so without a bound the states never end. */
const limit = 2;
let commits = 0;

export const start = () => {
  if (phase !== 'before') return;
  store.profilerStore.startProfiling();
  devtools.settle();
  phase = 'during';
};

/**
 * Each argument tells whether the input changes. All changes are in one commit. The second commit
 * changes one input: DevTools compares each commit with the one before, whatever that changed.
 */
export const commit = (label: Bit, theme: Bit, first: Bit, state: Bit) => {
  const count = label + theme + first + state;
  if (phase === 'after' || count === 0 || commits === limit || (commits === 1 && count > 1)) return;
  commits++;
  const changes = {label, theme, first, state};
  for (const input of ['label', 'theme', 'first', 'state'] as const)
    if (changes[input] === 1) now[input] = now[input] === 0 ? 1 : 0;
  run(() => {
    if (label || theme) render();
    if (first) setFirst!(now.first);
    if (state) setOwn(now.state);
  });
  devtools.settle();
  if (phase === 'before') began = {...now};
};

export const stop = () => {
  if (phase !== 'during') return;
  store.profilerStore.stopProfiling();
  devtools.settle();
  phase = 'after';
};

/** The reasons as DevTools has them, by the names of the inputs. A component without any is not listed. */
const readCommit = (descriptions: Iterable<[number, any]>) => {
  const reasons: Record<Component, Set<string>> = {
    App: new Set(),
    Counter: new Set(),
    Box: new Set(),
  };
  for (const [id, {props, context, state, hooks}] of descriptions) {
    const name = store.getElementByID(id).displayName as Component;
    for (const prop of props) reasons[name].add(prop);
    if (context) reasons[name].add('theme');
    if (state?.length > 0) reasons[name].add('state');
    if (hooks?.length > 0) reasons[name].add('first');
  }
  return reasons;
};
const readData = (data: any) =>
  [...(data?.dataForRoots.values() ?? [])].flatMap(({commitData}: any) =>
    commitData.map((item: any) => readCommit(item.changeDescriptions)),
  );

/** @refines ./ReasonsLog.tla */
export const refinesReasons = () => ({
  now: {...now},
  began: {...began},
  phase,
  // The backend has the log, and the store the profile.
  log: phase === 'before' ? [] : readData(fibers.getProfilingData()),
  profile: readData(store.profilerStore.profilingData),
});

export const neverThrows = () => root.errors.length === 0;
