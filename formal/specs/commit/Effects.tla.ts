// @mutant react-reconciler/src/ReactFiberCommitEffects.js :: inst.destroy = undefined; => void 0;
// @mutant react-reconciler/src/ReactFiberCommitWork.js :: recursivelyTraverseDisconnectPassiveEffects(finishedWork, true); => void 0;
// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: const forceSync = !disableSchedulerTimeoutInWorkLoop && didTimeout; => const forceSync = false; if (!forceSync) return performWorkOnRootViaSchedulerTask.bind(null, root);
// @mutant react-reconciler/src/ReactFiberWorkLoop.js :: scheduleCallback(NormalSchedulerPriority, () => void (NormalSchedulerPriority, ()
import {createRoot, flushSync, Host, React, world, type HostNode} from '../../src/commit-stable.ts';

/**
 * A component inside another one, inside an `<Activity>`. Each has one effect of each kind. The
 * effects and the commits go to `events`, and `observe` takes them one at a time, so the refinement
 * checks the order of the effects inside a commit too.
 */
type Kind = 'insertion' | 'layout' | 'passive';
/** In the order in which React runs their effects. */
type Name = 'child' | 'parent';
type Mode = 'gone' | 'hidden' | 'shown';
interface Node {
  mode: Mode;
  dep: number;
}
type Tree = Record<Name, Node>;
type Event =
  | {type: 'commit'; tree: Tree}
  | {type: 'start' | 'stop'; kind: Kind; name: Name; dep: number};

const limit = 2;
const names: ReadonlyArray<Name> = ['child', 'parent'];
let updates = 0;
let events: Array<Event> = [];
let props = {parent: 0, child: 0, hasChild: true, isHidden: false, isGone: false};

const useLog = (kind: Kind, name: Name, dep: number) => () => {
  events.push({type: 'start', kind, name, dep});
  return () => {
    events.push({type: 'stop', kind, name, dep});
  };
};
const Component = ({name, dep, children}: any) => {
  React.useInsertionEffect(useLog('insertion', name, dep), [dep]);
  React.useLayoutEffect(useLog('layout', name, dep), [dep]);
  React.useEffect(useLog('passive', name, dep), [dep]);
  return React.createElement(name, {value: dep}, children);
};
const App = ({parent, child, hasChild, isHidden, isGone}: typeof props) =>
  isGone
    ? null
    : React.createElement(
        React.Activity,
        {mode: isHidden ? 'hidden' : 'visible'},
        React.createElement(
          Component,
          {name: 'parent', dep: parent},
          hasChild ? React.createElement(Component, {name: 'child', dep: child}) : null,
        ),
      );

const readTree = (container: HostNode): Tree => {
  const tree: Tree = {parent: {mode: 'gone', dep: 0}, child: {mode: 'gone', dep: 0}};
  const visit = (node: HostNode, isHidden: boolean) => {
    const mode = isHidden || node.hidden ? 'hidden' : 'shown';
    if (node.kind === 'element') tree[node.type as Name] = {mode, dep: node.value};
    for (const child of node.children) visit(child, mode === 'hidden');
  };
  visit(container, false);
  return tree;
};
// An insertion effect runs before the host is complete, so the entry gets its tree at the end.
let commit: Extract<Event, {type: 'commit'}> | null = null;
Host.host.beforeCommit = (container: HostNode) => {
  commit = {type: 'commit', tree: readTree(container)};
  events.push(commit);
};
Host.host.afterCommit = (container: HostNode) => {
  if (commit !== null) commit.tree = readTree(container);
  commit = null;
};

const root = createRoot();

export const update = (
  change: 'parent' | 'child' | 'hasChild' | 'isHidden' | 'isGone',
  priority: 'sync' | 'transition',
) => {
  if (updates === limit || events.length > 0) return;
  // Two transitions at once are in EffectErrors.
  if (priority === 'transition' && !world.idle) return;
  updates++;
  props =
    change === 'parent' || change === 'child'
      ? {...props, [change]: 1 - props[change]}
      : {...props, [change]: !props[change]};
  const element = React.createElement(App, props);
  world.event(() => {
    if (priority === 'sync') flushSync(() => root.render(element));
    else React.startTransition(() => root.render(element));
  });
};

/** @fair */
export const run = () => {
  if (events.length > 0) return;
  world.runTask();
};

export const runUntilPaint = (reads: 6) => {
  if (events.length > 0) return;
  world.runTask(0, reads);
};

let tree = readTree(root.container);
let running: Record<Kind, Record<Name, number>> = {
  insertion: {parent: -1, child: -1},
  layout: {parent: -1, child: -1},
  passive: {parent: -1, child: -1},
};
let fresh: Array<[Kind, number]> = [];
let turn = 0;
let problem = '';

const isWanted = (kind: Kind, {mode}: Node) =>
  mode === 'shown' || (mode === 'hidden' && kind === 'insertion');

/** @fair */
export const observe = () => {
  const event = events.shift();
  if (event === undefined) return;
  if (event.type === 'commit') {
    tree = event.tree;
    fresh = [];
    return;
  }
  const {type, kind, name, dep} = event;
  // The cleanup that runs is the one that the last setup returned.
  if (type === 'stop' && running[kind][name] !== dep) problem = `${kind} of ${name} stops twice`;
  running = {...running, [kind]: {...running[kind], [name]: type === 'start' ? dep : -1}};
  if (type === 'start') fresh = [...fresh, [kind, names.indexOf(name) + 1]];
  const willRestart = type === 'stop' && kind === 'insertion' && isWanted(kind, tree[name]);
  turn = willRestart ? names.indexOf(name) + 1 : 0;
};

flushSync(() => root.render(React.createElement(App, props)));
world.settle();
while (events.length > 0) observe();
fresh = [];

const isDone = () => world.idle && events.length === 0;

export const stopsOnce = () => problem === '' && root.errors.length === 0;

/** What the app asked for last is what runs. */
export const settles = () =>
  !isDone() ||
  names.every(name => {
    const isGone = props.isGone || (name === 'child' && !props.hasChild);
    return (['insertion', 'layout', 'passive'] as const).every(
      kind =>
        running[kind][name] ===
        (isGone || (props.isHidden && kind !== 'insertion') ? -1 : props[name]),
    );
  });

/**
 * The work ends, and what the app asked for last stays.
 * @eventuallyAlways
 */
export const finishes = () => isDone() && settles();

/** @refines ./Effects.tla */
export const refinesEffects = () => ({
  tree: names.map(name => tree[name]),
  running: {
    insertion: names.map(name => running.insertion[name]),
    layout: names.map(name => running.layout[name]),
    passive: names.map(name => running.passive[name]),
  },
  fresh: new Set(fresh),
  turn,
});
