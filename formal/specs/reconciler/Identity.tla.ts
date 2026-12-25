// @mutant react-reconciler/src/ReactFiberHooks.js :: const globalClientId = globalClientIdCounter++; => const globalClientId = globalClientIdCounter;
// @mutant react-reconciler/src/ReactFiberHooks.js :: if (currentMemoCache != null) { => if (false) {
/**
 * `useId` "returns a unique ID string associated with this particular useId call
 * in this particular component", and `useMemoCache`, which the compiler's output
 * calls, keeps what the last commit put in, also when React drops a render.
 */
import {createRoot, dispatch, flushSync, React, world} from '../../src/reconciler.ts';

const limit = 2;
let updates = 0;
let wanted = {count: 0, input: 0, size: 1};
let set: (state: typeof wanted) => void = () => {};
/** Whether the first item computed again what is on the screen. */
let isWasted = false;
let screenInput = -1;

const empty = Symbol.for('react.memo_cache_sentinel');
/** `useMemo(() => compute(input), [input])` as the compiler writes it. */
const useCompiled = (input: number, isFirst: boolean) => {
  const cache = React.__COMPILER_RUNTIME.c(2);
  if (cache[0] === empty || cache[0] !== input) {
    if (isFirst && input === screenInput) isWasted = true;
    cache[0] = input;
    cache[1] = {input};
  }
  return cache[1] as {input: number};
};
const Item = ({input, isFirst}: {input: number; isFirst: boolean}) => {
  const [first, second] = [React.useId(), React.useId()];
  const {input: seen} = useCompiled(input, isFirst);
  React.useLayoutEffect(() => {
    if (isFirst) screenInput = input;
  });
  return React.createElement('i', {value: `${first} ${second} ${seen}`});
};
const App = () => {
  const [state, setState] = React.useState(wanted);
  set = setState;
  return Array.from({length: state.size}, (_, key) =>
    React.createElement(Item, {key, input: state.input, isFirst: key === 0}),
  );
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));

const items = () =>
  root.container.children.map(({value}: any) => {
    const [first, second, input] = (value as string).split(' ');
    return {first, second, input: Number(input)};
  });
const firstIds = items()[0];

export const update = (
  what: 'count' | 'input' | 'grow' | 'shrink',
  how: 'click' | 'transition',
) => {
  if (updates === limit) return;
  updates++;
  wanted = {
    count: what === 'count' ? wanted.count + 1 : wanted.count,
    input: what === 'input' ? wanted.input + 1 : wanted.input,
    size: what === 'grow' ? wanted.size + 1 : what === 'shrink' ? 1 : wanted.size,
  };
  dispatch(how === 'click' ? 'discrete' : 'default', () =>
    how === 'transition' ? React.startTransition(() => set(wanted)) : set(wanted),
  );
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 5 | 7) => {
  world.runTask(0, reads);
};

export const idsAreUnique = () => {
  const ids = items().flatMap(({first, second}) => [first, second]);
  return new Set(ids).size === ids.length;
};

/** The first item stays mounted, so it keeps its ids. */
export const idsAreStable = () =>
  items()[0].first === firstIds.first && items()[0].second === firstIds.second;

/** An item that is on the screen doesn't compute the same again. */
export const cacheKeeps = () => !isWasted;

export const cacheFollowsTheInput = () =>
  !world.idle || items().every(({input}) => input === wanted.input);

/** @alwaysEventually */
export const finishes = () => world.idle && items().length === wanted.size;
