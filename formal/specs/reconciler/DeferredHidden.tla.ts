// @mutant react-reconciler/src/ReactFiberHooks.js :: if (isCurrentTreeHidden()) { => if (false) {
/**
 * `useDeferredValue` in an `Activity`: "Revealing a prerendered tree is
 * considered the same as mounting new one". It shows the initial value first,
 * unless React has already rendered the final value while the tree was hidden.
 */
import {createRoot, dispatch, flushSync, React, world} from '../../src/reconciler.ts';

const limit = 2;
let updates = 0;
let hasYielded = false;
let typed = 0;
let isOpen = false;
/** Whether React finished everything while the tree was hidden with this text. */
let isPrerendered = false;
/** What the tree showed since it opened. */
let seen: Array<string | number> = [];
/** Whether it showed a value of an older text when it opened. */
let wasStale = false;
let set: (state: {isOpen: boolean; typed: number}) => void = () => {};

const Slow = ({value}: {value: string | number}) => React.createElement('i', {value});
const Results = ({text}: {text: number}) => {
  const value = React.useDeferredValue(text as string | number, 'initial');
  React.useLayoutEffect(
    () => () => {
      seen = [];
    },
    [],
  );
  React.useLayoutEffect(() => {
    if (seen.length === 0 && value !== 'initial' && value !== text) wasStale = true;
    seen = [...seen, value];
  }, [value]);
  return [
    React.createElement(Slow, {key: 'a', value}),
    React.createElement(Slow, {key: 'b', value}),
  ];
};
const App = () => {
  const [state, setState] = React.useState({isOpen, typed});
  set = setState;
  return [
    React.createElement('b', {key: 'b', value: state.typed}),
    React.createElement(
      React.Activity,
      {key: 'r', mode: state.isOpen ? 'visible' : 'hidden'},
      React.createElement(Results, {text: state.typed}),
    ),
  ];
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));
const tree = () => root.container.children.slice(1);
const isShown = () => tree().length > 0 && tree()[0].hidden !== true;
const value = () => tree()[0]?.value as number | 'initial' | undefined;

const update = (how: 'click' | 'transition') => {
  updates++;
  const state = {isOpen, typed};
  dispatch(how === 'click' ? 'discrete' : 'default', () =>
    how === 'transition' ? React.startTransition(() => set(state)) : set(state),
  );
};
export const type = (how: 'click' | 'transition') => {
  if (updates === limit) return;
  typed++;
  isPrerendered = false;
  update(how);
};
export const toggle = (how: 'click' | 'transition') => {
  if (updates === limit) return;
  isOpen = !isOpen;
  isPrerendered = isOpen && world.idle;
  update(how);
};

/** @fair */
export const run = () => {
  world.runTask();
};

/** One render of all yields, to have fewer states. `HiddenTree` and `DeferredInitial` yield more. */
export const runUntilPaint = (reads: 5) => {
  if (hasYielded || world.idle) return;
  hasYielded = true;
  world.runTask(0, reads);
};

export const neverTears = () => tree()[0]?.value === tree()[1]?.value;

/** The initial value comes first or not at all. */
export const startsOnce = () => seen.lastIndexOf('initial') <= 0;

/** A tree that opens is like a new one, so there is no old value to keep on the screen. */
export const startsFresh = () => !wasStale;

export const usesWhatIsPrerendered = () => !isPrerendered || !seen.includes('initial');

/**
 * The hidden tree is up to date in the end too.
 *
 * @alwaysEventually
 */
export const finishes = () =>
  world.idle &&
  isShown() === isOpen &&
  root.container.children[0].value === typed &&
  value() === typed;

/** @refines ./DeferredHidden.tla */
export const refinesDeferredHidden = () => {
  const current = value();
  return {
    typed,
    text: root.container.children[0].value as number,
    open: isShown(),
    body: current === undefined ? 'none' : current === 'initial' ? 'initial' : 'value',
    value: typeof current === 'number' ? current : 0,
  };
};
