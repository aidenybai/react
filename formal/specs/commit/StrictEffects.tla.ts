// @mutant react-reconciler/src/ReactFiberWorkLoop.js :: disconnectPassiveEffect(fiber, false); => void 0;
// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: performWorkOnRootViaSchedulerTask.bind(null, root), => () => null,
// @mutant react-reconciler/src/ReactFiberWorkLoop.js :: scheduleCallback(NormalSchedulerPriority, () => void (NormalSchedulerPriority, ()
import {createRoot, flushSync, React, world, type HostNode} from '../../src/commit-dev.ts';

/**
 * Strict Mode in development runs the effects of a component that appears twice: start, stop, start.
 * `b` is inside `<StrictMode>` and an `<Activity>`, `a` is outside of Strict Mode.
 */
type Kind = 'layout' | 'passive' | 'ref';

const limit = 2;
const kinds: ReadonlyArray<Kind> = ['layout', 'passive', 'ref'];
let updates = 0;
let props = {dep: 0, hasChild: false, isHidden: false};
/** What each effect did since the last rest, as `+` for a start and `-` for a stop. */
let log: Record<string, string> = {};
let running: Record<string, boolean> = {};
let problem = '';
/** What was on the screen at the last rest. */
let before: ReadonlyArray<string> = [];

const useLog = (name: string, kind: Kind) => () => {
  const id = `${name} ${kind}`;
  if (running[id]) problem = `${id} runs twice`;
  running = {...running, [id]: true};
  log = {...log, [id]: (log[id] ?? '') + '+'};
  return () => {
    if (!running[id]) problem = `${id} is cleaned up twice`;
    running = {...running, [id]: false};
    log = {...log, [id]: (log[id] ?? '') + '-'};
  };
};
const Component = ({name, dep}: {name: string; dep: number}) => {
  React.useLayoutEffect(useLog(name, 'layout'), [dep]);
  React.useEffect(useLog(name, 'passive'), [dep]);
  const ref = React.useCallback(useLog(name, 'ref'), [dep]);
  return React.createElement(name, {value: dep, ref});
};
const App = ({dep, hasChild, isHidden}: typeof props) => [
  React.createElement(Component, {key: 'a', name: 'a', dep}),
  React.createElement(
    React.StrictMode,
    {key: 'strict'},
    React.createElement(
      React.Activity,
      {mode: isHidden ? 'hidden' : 'visible'},
      hasChild ? React.createElement(Component, {name: 'b', dep}) : null,
    ),
  ),
];
const root = createRoot();

const getShown = (): Array<string> => {
  const visit = (node: HostNode): Array<string> =>
    node.hidden
      ? []
      : [
          ...(node.type === undefined ? [] : [`${node.type} ${node.value}`]),
          ...node.children.flatMap(visit),
        ];
  return visit(root.container);
};
const rest = () => {
  before = getShown();
  log = {};
};
flushSync(() => root.render(React.createElement(App, props)));
world.settle();
rest();

export const update = (
  change: 'dep' | 'hasChild' | 'isHidden',
  priority: 'sync' | 'transition',
) => {
  if (updates === limit || !world.idle) return;
  updates++;
  rest();
  props = change === 'dep' ? {...props, dep: 1 - props.dep} : {...props, [change]: !props[change]};
  const render = () => root.render(React.createElement(App, props));
  world.event(() => (priority === 'sync' ? flushSync(render) : React.startTransition(render)));
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 6 | 9) => {
  world.runTask(0, reads);
};

export const pairsEffects = () => problem === '';

/** At rest each effect did what the change of the screen asks for, and twice only if it appeared. */
export const runsTwiceOnlyToAppear = () => {
  if (!world.idle || updates === 0) return true;
  const after = getShown();
  return ['a', 'b'].every(name =>
    kinds.every(kind => {
      const old = before.find(id => id.startsWith(name));
      const now = after.find(id => id.startsWith(name));
      const appears = name === 'b' ? '+-+' : '+';
      const wanted =
        old === now ? '' : old === undefined ? appears : now === undefined ? '-' : '-+';
      const id = `${name} ${kind}`;
      return (log[id] ?? '') === wanted && (running[id] ?? false) === (now !== undefined);
    }),
  );
};

const showsTheProps = () =>
  getShown().join() ===
  [`a ${props.dep}`, ...(props.hasChild && !props.isHidden ? [`b ${props.dep}`] : [])].join();

/**
 * The work ends, and what the app asked for last stays.
 * @eventuallyAlways
 */
export const finishes = () => world.idle && runsTwiceOnlyToAppear() && showsTheProps();
