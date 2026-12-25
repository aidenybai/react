// @mutant react-reconciler/src/ReactFiberWorkLoop.js :: incompleteWork.actualDuration = actualDuration; => void 0;
// @mutant react-reconciler/src/ReactProfilerTimer.js :: fiber.actualDuration += child.actualDuration; => void 0;
import {createRoot, flushSync, React, world} from '../../src/commit-profile.ts';

/**
 * What `<Profiler>` tells when a component throws or suspends. The clock moves only while a component
 * renders: `a` takes 1 ms, `b` 10, the fallback `f` 100 and an attempt that throws 1000.
 */
type Way = 'throw in render' | 'throw in layout' | 'throw in passive' | 'suspend';
type Priority = 'sync' | 'transition';

const h: any = React.createElement;
let isUsed = false;
let problem = '';
interface Report {
  readonly phase: string;
  readonly actual: number;
  readonly base: number;
}
let reports: Array<Report> = [];
let lastCommit = 0;
const times: Readonly<Record<string, number>> = {a: 1, b: 10, f: 100};
const onRender = (
  _id: string,
  phase: string,
  actual: number,
  base: number,
  start: number,
  commit: number,
) => {
  // `baseDuration` is the time of what is on the screen now.
  const shown = root.container.children.filter(node => !node.hidden);
  const wanted = shown.reduce((sum, {type}) => sum + times[type!], 0);
  if (base !== wanted) problem = `baseDuration is ${base}, not ${wanted}`;
  if (start < lastCommit || start + actual > commit) problem = 'Two renders overlap';
  lastCommit = commit;
  // While the fallback stays, React may try `b` again, which changes nothing.
  const isRetry =
    reports.at(-1)?.base === base && actual === times.b && resource.status === 'pending';
  if (!isRetry) reports.push({phase, actual, base});
};
const root = createRoot();

const A = () => {
  world.advance(1);
  return h('a');
};
const Fallback = () => {
  world.advance(100);
  return h('f');
};
const listeners: Array<() => void> = [];
const resource: any = {
  status: 'pending',
  then: (listener: () => void) => void listeners.push(listener),
};
const B = ({way}: {way: Way | null}) => {
  world.advance(way === 'throw in render' ? 1000 : 10);
  if (way === 'throw in render') throw new Error('failure');
  React.useLayoutEffect(() => {
    if (way === 'throw in layout') throw new Error('failure');
  }, [way]);
  React.useEffect(() => {
    if (way === 'throw in passive') throw new Error('failure');
  }, [way]);
  if (way === 'suspend') React.use(resource);
  return h('b');
};
class Boundary extends React.Component {
  static getDerivedStateFromError = () => ({hasFailed: true});
  state = {hasFailed: false};
  render() {
    return this.state.hasFailed ? h(Fallback) : (this as any).props.children;
  }
}
const App = ({way}: {way: Way | null}) =>
  h(
    React.Profiler,
    {id: 'app', onRender},
    h(A),
    h(Boundary, null, h(React.Suspense, {fallback: h(Fallback)}, h(B, {way}))),
  );

const settle = () => {
  world.settle();
  while (world.timers.length > 0) {
    world.runTimer();
    world.settle();
  }
};
let current: {way: Way; priority: Priority; isMount: boolean} | null = null;

export const start = (way: Way, priority: Priority, isMount: boolean) => {
  if (current !== null) return;
  current = {way, priority, isMount};
  if (!isMount) {
    flushSync(() => root.render(h(App, {way: null})));
    settle();
  }
  reports = [];
  const render = () => root.render(h(App, {way}));
  world.event(() => (priority === 'sync' ? flushSync(render) : React.startTransition(render)));
  settle();
};

/**
 * The data arrives, or time goes on.
 * @fair
 */
export const proceed = () => {
  if (current === null) return;
  if (resource.status === 'pending') {
    resource.status = 'fulfilled';
    world.event(() => listeners.forEach(listener => listener()));
  }
  settle();
};

/** The time of what React rendered for each commit, without what it threw away before. */
const getWanted = (): ReadonlyArray<number> => {
  const {way, priority, isMount} = current!;
  if (way === 'throw in render') return [1101];
  // The first commit shows `b`, and the error of its effect replaces it.
  if (way !== 'suspend') return [11, 100];
  // A transition keeps the screen until it has everything.
  return priority === 'transition' && !isMount ? [11] : [111, 10];
};

export const reportsTheTimes = () => {
  if (current === null) return problem === '';
  const wanted = getWanted();
  return problem === '' && reports.every(({actual}, index) => actual === wanted[index]);
};

export const reportsThePhases = () =>
  reports.every(({phase}, index) => {
    if (index === 0) return phase === (current!.isMount ? 'mount' : 'update');
    // An error in an effect that runs with the commit makes a nested update.
    if (current!.way === 'throw in layout') return phase === 'nested-update';
    return phase === 'update' || (phase === 'nested-update' && current!.way === 'throw in passive');
  });

/** @eventuallyAlways */
export const reportsEachCommit = () =>
  current === null || (world.idle && reports.length === getWanted().length);
