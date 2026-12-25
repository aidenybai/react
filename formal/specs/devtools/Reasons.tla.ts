// @mutant react-devtools-shared/src/backend/fiber/shared/DevToolsFiberChangeDetection.js :: if (!is(prevContext.memoizedValue, nextContext.memoizedValue)) { => if (false) {
// @mutant react-devtools-shared/src/backend/fiber/shared/DevToolsFiberChangeDetection.js :: if (prev[key] !== next[key]) { => if (true) {
// @mutant react-devtools-shared/src/backend/fiber/shared/DevToolsFiberChangeDetection.js :: indices.push(index); => indices.push(0);
import {
  connect,
  createRoot,
  flushSync,
  install,
  React,
  Reconciler,
  world,
} from '../../src/devtools.ts';

const hook = install();
(Reconciler as any).injectIntoDevTools();
const h = React.createElement as any;
const Theme = React.createContext('light');
const createSetter = () => ({set: (_value: unknown): void => {}});
const first = createSetter();
const second = createSetter();
const own = createSetter();

/** Hooks with a value that DevTools compares, and one without between them. */
const Counter = (_props: any) => {
  const [, setFirst] = React.useState(0) as [number, (value: unknown) => void];
  React.useRef(null);
  const [, setSecond] = React.useReducer((_state: unknown, next: unknown) => next, 0) as any;
  React.useContext(Theme);
  first.set = setFirst;
  second.set = setSecond;
  return null;
};
class Box extends (React.Component as any) {
  static contextType = Theme;
  state = {width: 0, height: 0};
  render() {
    own.set = value => (this as any).setState({width: value});
    return null;
  }
}
const App = ({label, theme}: any) =>
  h(
    Theme.Provider,
    {value: theme},
    h(Counter, {label, size: 1}),
    h(Box, {label, size: 1}),
    h('p', {title: label}),
  );

const root = createRoot();
const render = (label: number, theme: string) => root.render(h(App, {label, theme}));
const commit = (run: () => void) => {
  flushSync(run);
  world.settle();
};
commit(() => render(0, 'light'));
const devtools = connect(hook);
devtools.settle();
devtools.store.recordChangeDescriptions = true;

/** React keeps what it saw, so the check is an action that runs once, from the start. */
let isOver = false;
let failure: string | null = null;
const show = (value: unknown) => JSON.stringify(value);
const compare = (name: string, seen: unknown, expected: unknown) => {
  if (show(seen) !== show(expected))
    failure ??= `${name}: ${show(seen)} instead of ${show(expected)}`;
};

/**
 * The Profiler tells for each component that rendered what had changed, and nothing else.
 * Each render calls the same Hooks: see repros/bugs/devtools-conditional-use.ts.
 */
export const explains = (
  hasLabel: boolean,
  hasTheme: boolean,
  hasFirst: boolean,
  hasSecond: boolean,
  hasState: boolean,
) => {
  if (isOver) return;
  isOver = true;
  const {store} = devtools;
  store.profilerStore.startProfiling();
  devtools.settle();
  commit(() => {
    if (hasLabel || hasTheme) render(hasLabel ? 1 : 0, hasTheme ? 'dark' : 'light');
    if (hasFirst) first.set(1);
    if (hasSecond) second.set(1);
    if (hasState) own.set(1);
  });
  store.profilerStore.stopProfiling();
  devtools.settle();
  const isRendering = hasLabel || hasTheme;
  if (!isRendering && !hasFirst && !hasSecond && !hasState) {
    compare('data', store.profilerStore.profilingData, null);
    return;
  }
  const commits: Array<any> = [...store.profilerStore.profilingData.dataForRoots.values()].flatMap(
    ({commitData}: any) => commitData,
  );
  compare('commits', commits.length, 1);
  const reasons: Record<string, any> = {};
  for (const [id, reason] of commits[0]?.changeDescriptions ?? [])
    reasons[store.getElementByID(id).displayName] = reason;
  const props = hasLabel ? ['label'] : [];
  const hooks = [hasFirst ? 0 : -1, hasSecond ? 2 : -1].filter(index => index >= 0);
  const rendered = [
    ...(isRendering ? ['App'] : []),
    ...(isRendering || hasFirst || hasSecond ? ['Counter'] : []),
    ...(isRendering || hasState ? ['Box'] : []),
  ];
  compare('components', Object.keys(reasons).sort(), rendered.sort());
  if (reasons.App !== undefined)
    compare('App', reasons.App, {
      context: false,
      didHooksChange: false,
      isFirstMount: false,
      props: [...props, ...(hasTheme ? ['theme'] : [])],
      state: null,
      hooks: [],
    });
  if (reasons.Counter !== undefined)
    compare('Counter', reasons.Counter, {
      context: hasTheme,
      didHooksChange: hooks.length > 0,
      isFirstMount: false,
      props,
      state: null,
      hooks,
    });
  if (reasons.Box !== undefined)
    compare('Box', reasons.Box, {
      context: hasTheme,
      didHooksChange: false,
      isFirstMount: false,
      props,
      state: hasState ? ['width'] : [],
    });
};

export const neverFails = () => failure === null;
