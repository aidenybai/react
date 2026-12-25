// @mutant react-reconciler/src/ReactFiberUnwindWork.js :: popProvider(context, interruptedWork); => void context;
// @mutant react-reconciler/src/ReactFiberUnwindWork.js :: popHostContext(interruptedWork); => void 0;
import {logged} from '../../src/treeConsole.ts';
import {
  atPriority,
  createRoot,
  flushSync,
  React,
  SYNC,
  world,
  type HostNode,
} from '../../src/treeDev.ts';
import {isCurrentTreeHidden} from '../../.source/tree-dev/packages/react-reconciler/src/ReactFiberHiddenContext.js';
import {
  getShellBoundary,
  getSuspenseHandler,
  suspenseStackCursor,
} from '../../.source/tree-dev/packages/react-reconciler/src/ReactFiberSuspenseContext.js';

/**
 * A render is left at any point: a component throws or suspends under providers,
 * namespaces, boundaries and an Activity, or a more urgent update interrupts it.
 * All that renders after this still sees the context of its own place.
 */
type Mode = 'fine' | 'throws' | 'suspends';

const {createElement} = React;
const limit = 2;
world.yields = 1;
const Context = React.createContext(0);
const never: any = {then() {}};
let updates = 0;
let wanted: Mode = 'fine';
let update: (next: {mode: Mode; turn: number}) => void = () => {};

/** A new node in each turn, which gets its namespace from the place that React thinks it is in. */
const Probe = ({turn, id}: {turn: number; id: string}) =>
  createElement(id, {key: turn, value: React.useContext(Context)});
const Leaf = ({mode, turn}: {mode: Mode; turn: number}) => {
  if (mode === 'throws') throw new Error('The error of the test');
  if (mode === 'suspends') React.use(never);
  return createElement(Probe, {turn, id: 'leaf'});
};
class Boundary extends React.Component {
  declare props: {turn: number; children: unknown};
  state = {hasFailed: false};
  static getDerivedStateFromError() {
    return {hasFailed: true};
  }
  render() {
    const {turn, children} = this.props;
    return this.state.hasFailed ? createElement(Probe, {turn, id: 'failed'}) : children;
  }
}
const App = () => {
  const [{mode, turn}, set] = React.useState({mode: 'fine', turn: 0});
  update = set;
  const probe = (id: string) => createElement(Probe, {key: id, turn, id});
  return [
    createElement(
      'svg',
      {key: 'svg'},
      createElement(
        Context.Provider,
        {value: 1},
        createElement(
          React.Suspense,
          {fallback: probe('fallback')},
          createElement(
            'foreignObject',
            null,
            createElement(
              Boundary as any,
              {key: turn, turn},
              createElement(
                Context.Provider,
                {value: 2},
                createElement(
                  React.Activity,
                  {mode: 'visible'},
                  createElement('svg', null, createElement(Leaf, {mode, turn})),
                ),
              ),
              probe('inside'),
            ),
          ),
        ),
        probe('near'),
      ),
    ),
    probe('outside'),
  ];
};
const root = createRoot();
flushSync(() => root.render(createElement(App, null)));
world.settle();

export const render = (mode: Mode, isUrgent: boolean) => {
  if (updates === limit) return;
  updates++;
  wanted = mode;
  const next = {mode, turn: updates};
  world.event(() => {
    if (isUrgent) atPriority(SYNC, () => update(next));
    else React.startTransition(() => update(next));
  });
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 7 | 10) => {
  world.runTask(0, reads);
};

/** @fair */
export const runTimer = () => {
  world.runTimer();
};

const places: Record<string, readonly [value: number, namespace: string]> = {
  leaf: [2, 'svg'],
  inside: [1, 'html'],
  failed: [1, 'html'],
  fallback: [1, 'svg'],
  near: [1, 'svg'],
  outside: [0, 'html'],
};
const list = (node: HostNode): ReadonlyArray<HostNode> => [node, ...node.children.flatMap(list)];

export const eachIsInItsPlace = () =>
  list(root.container).every(node => {
    const place = places[node.type];
    return place === undefined || (node.value === place[0] && node.namespace === place[1]);
  });

/** React logs a pop that doesn't fit its push. It has nothing else to log here. */
export const logsNothing = () => logged.length === 0;

/** Nothing is left on the stacks between two renders. */
export const stacksAreEmpty = () =>
  world.tasks.length > 0 ||
  (getSuspenseHandler() === null &&
    getShellBoundary() === null &&
    suspenseStackCursor.current === 0 &&
    !isCurrentTreeHidden());

/** @eventuallyAlways */
export const showsTheLastMode = () => {
  const types = list(root.container)
    .filter(node => !node.hidden)
    .map(node => node.type);
  const shown = {fine: 'leaf', throws: 'failed', suspends: 'fallback'}[wanted];
  return types.includes(shown) || wanted === 'suspends';
};
