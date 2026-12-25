// @mutant react-reconciler/src/ReactFiberHooks.js :: } while (didScheduleRenderPhaseUpdateDuringThisPass); => } while (false);
// @mutant react-reconciler/src/ReactFiberHooks.js :: current.lanes = mergeLanes(current.lanes, renderLanes); => (current);
/**
 * A component that sets its own state while it renders: "React will re-render
 * the component immediately after it exits with a return statement, and before
 * rendering the children", so a child never renders with the state in between.
 */
import {createRoot, dispatch, flushSync, React, world} from '../../src/reconciler.ts';

const limit = 2;
let updates = 0;
let wanted = 0;
let add: (count: number) => void = () => {};
let bump: () => void = () => {};
let bumps = 0;
/** How many commits changed the value, the first one included. */
let commits = 0;
let wrongRender: string | null = null;

const Child = ({count, previous, parity}: {count: number; previous: number; parity: string}) => {
  if (previous !== count || parity !== (count % 2 === 0 ? 'even' : 'odd'))
    wrongRender = `${count} with ${previous} and ${parity}`;
  return React.createElement('p', {value: `${count} ${parity}`});
};
/** "Storing information from previous renders": https://react.dev/reference/react/useState. */
const Counter = ({count}: {count: number}) => {
  const [previous, setPrevious] = React.useState(0);
  const [parity, setParity] = React.useState('even');
  // Counts how often the count changed. Events of the user add to it as well.
  const [changes, setChanges] = React.useState(0);
  bump = () => setChanges((state: number) => state + 10);
  React.useInsertionEffect(() => {
    commits++;
  }, [count]);
  if (count !== previous) {
    // One step at a time, so that it takes more than one render to get there.
    setPrevious(previous < count ? previous + 1 : previous - 1);
    if (Math.abs(count - previous) === 1) setChanges((state: number) => state + 1);
  }
  if (parity !== (count % 2 === 0 ? 'even' : 'odd')) setParity(count % 2 === 0 ? 'even' : 'odd');
  return [
    React.createElement(Child, {key: 'p', count, previous, parity}),
    React.createElement('i', {key: 'i', value: changes}),
  ];
};
const App = () => {
  const [count, setCount] = React.useState(0);
  add = by => setCount((state: number) => state + by);
  return React.createElement(Counter, {count});
};
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));

const shownValue = () => Number.parseInt(root.container.children[0].value as string, 10);

export const update = (by: 1 | 2, how: 'click' | 'transition') => {
  if (updates === limit) return;
  updates++;
  wanted += by;
  dispatch(how === 'click' ? 'discrete' : 'default', () =>
    how === 'transition' ? React.startTransition(() => add(by)) : add(by),
  );
};

/**
 * No transition changes the counter while React may render a change of the value, because the next
 * commit would lose the count of it: repros/bugs/reconciler-render-update-lost.ts.
 */
export const alsoBump = (how: 'click' | 'transition') => {
  if (updates === limit) return;
  if (how === 'transition' && shownValue() !== wanted) return;
  updates++;
  bumps++;
  dispatch(how === 'click' ? 'discrete' : 'default', () =>
    how === 'transition' ? React.startTransition(() => bump()) : bump(),
  );
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 5 | 6) => {
  world.runTask(0, reads);
};

/** The updates of a render count once when it commits, and not at all when React drops it. */
export const countsEachCommitOnce = () =>
  (root.container.children[1].value as number) % 10 === commits - 1;

export const childrenSeeNoStateInBetween = () => wrongRender === null;

/** @alwaysEventually */
export const finishes = () =>
  world.idle &&
  root.container.children[0].value === `${wanted} ${wanted % 2 ? 'odd' : 'even'}` &&
  Math.floor((root.container.children[1].value as number) / 10) === bumps;

/** @refines ./RenderUpdates.tla */
export const refinesRenderUpdates = () => {
  const value = shownValue();
  const changes = root.container.children[1].value as number;
  return {
    added: wanted,
    bumps,
    value,
    // The child checks what the component stored.
    previous: wrongRender === null ? value : -1,
    changes: changes % 10,
    bumped: Math.floor(changes / 10),
  };
};
