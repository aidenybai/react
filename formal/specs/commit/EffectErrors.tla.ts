// @mutant react-reconciler/src/ReactFiberCommitEffects.js :: inst.destroy = undefined; => void 0;
// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: const forceSync = !disableSchedulerTimeoutInWorkLoop && didTimeout; => const forceSync = false; if (!forceSync) return performWorkOnRootViaSchedulerTask.bind(null, root);
// @mutant react-reconciler/src/ReactFiberWorkLoop.js :: scheduleCallback(NormalSchedulerPriority, () => void (NormalSchedulerPriority, ()
import {createRoot, flushSync, React, world, type HostNode} from '../../src/commit-stable.ts';

/**
 * One effect or cleanup of `b` throws. `b` and `c` are in an error boundary inside an `<Activity>`,
 * and `a` is outside of both. Whatever throws, each effect that ran is cleaned up once, the
 * boundary shows its fallback, and `a` notices nothing.
 */
type Kind = 'insertion' | 'layout' | 'passive' | 'ref';
type Phase = 'start' | 'stop';

const limit = 2;
let updates = 0;
let props = {dep: 0, hasChild: true, isHidden: false};
let thrower: `${Kind} ${Phase}` | null = null;
let hasThrown = false;
/** The effects that have run and have not been cleaned up, with the value that they closed over. */
let running: Record<string, number> = {};
let problem = '';

const throwIfWanted = (name: string, kind: Kind, phase: Phase) => {
  if (name !== 'b' || thrower !== `${kind} ${phase}`) return;
  thrower = null;
  hasThrown = true;
  throw new Error('An effect failed');
};
const useLog = (name: string, kind: Kind, dep: number) => (node?: unknown) => {
  // A ref that threw has no cleanup, so React calls it with null instead.
  if (node === null) return;
  const id = `${name} ${kind}`;
  throwIfWanted(name, kind, 'start');
  if (id in running) problem = `${id} runs twice`;
  running = {...running, [id]: dep};
  return () => {
    if (running[id] !== dep) problem = `${id} is cleaned up twice`;
    const {[id]: _, ...rest} = running;
    running = rest;
    throwIfWanted(name, kind, 'stop');
  };
};
const Component = ({name, dep}: {name: string; dep: number}) => {
  React.useInsertionEffect(useLog(name, 'insertion', dep), [dep]);
  React.useLayoutEffect(useLog(name, 'layout', dep), [dep]);
  React.useEffect(useLog(name, 'passive', dep), [dep]);
  const ref = React.useCallback(useLog(name, 'ref', dep), [dep]);
  return React.createElement(name, {value: dep, ref});
};
class Boundary extends React.Component {
  state = {hasFailed: false};
  static getDerivedStateFromError() {
    return {hasFailed: true};
  }
  render() {
    const {hasFailed} = (this as any).state;
    return hasFailed ? React.createElement('fallback') : (this as any).props.children;
  }
}
const App = ({dep, hasChild, isHidden}: typeof props) => [
  React.createElement(Component, {key: 'a', name: 'a', dep}),
  React.createElement(
    React.Activity,
    {key: 'activity', mode: isHidden ? 'hidden' : 'visible'},
    React.createElement(
      Boundary,
      null,
      hasChild ? React.createElement(Component, {key: 'b', name: 'b', dep}) : null,
      React.createElement(Component, {key: 'c', name: 'c', dep}),
    ),
  ),
];
const root = createRoot();
flushSync(() => root.render(React.createElement(App, props)));
world.settle();

/** Picks what throws, once, the next time that it runs. */
export const fail = (kind: Kind, phase: Phase) => {
  if (updates === 0 && thrower === null) thrower = `${kind} ${phase}`;
};

// One task may yield early, which keeps the states few.
world.yields = 1;

type Change = 'dep sync' | 'dep transition' | 'child sync' | 'hidden transition';

export const update = (change: Change) => {
  if (updates === limit) return;
  // As the second one it does what it does as the first one.
  if (updates === 1 && change === 'dep transition') return;
  updates++;
  if (change === 'child sync') props = {...props, hasChild: !props.hasChild};
  else if (change === 'hidden transition') props = {...props, isHidden: !props.isHidden};
  else props = {...props, dep: 1 - props.dep};
  const render = () => root.render(React.createElement(App, props));
  world.event(() => (change.endsWith('sync') ? flushSync(render) : React.startTransition(render)));
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = () => {
  world.runTask(0, 8);
};

export const pairsEffects = () => problem === '';

const find = (node: HostNode, type: string): HostNode | undefined =>
  node.type === type ? node : node.children.map(child => find(child, type)).find(Boolean);

export const showsTheFallback = () =>
  !world.idle || hasThrown === (find(root.container, 'fallback') !== undefined);

/** At rest, exactly the effects of what is on the screen run, with their last value. */
export const runsTheEffectsOfTheScreen = () => {
  if (!world.idle) return true;
  const wanted = ['a', 'b', 'c'].flatMap(name => {
    const node = find(root.container, name);
    if (node === undefined) return [];
    return ['insertion', 'layout', 'passive', 'ref']
      .filter(kind => !node.hidden || kind === 'insertion')
      .map(kind => `${name} ${kind} ${node.value}`);
  });
  const found = Object.entries(running).map(([id, dep]) => `${id} ${dep}`);
  return wanted.length === found.length && wanted.every(id => found.includes(id));
};

/** The boundary gets the error, so the root has nothing to report as uncaught. */
export const catchesTheError = () =>
  root.errors.every(({kind}) => kind === 'caught') && root.errors.length <= (hasThrown ? 1 : 0);

const showsTheProps = () => find(root.container, 'a')?.value === props.dep;

/**
 * The work ends, and what the app asked for last stays.
 * @eventuallyAlways
 */
export const finishes = () => world.idle && runsTheEffectsOfTheScreen() && showsTheProps();
