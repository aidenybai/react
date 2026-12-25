// @mutant react-reconciler/src/ReactFiberApplyGesture.js :: removeRootViewTransitionClone(root.containerInfo, rootClone); => void 0;
// @mutant react-reconciler/src/ReactFiberApplyGesture.js :: commitUpdate(clone, type, oldProps, newProps, finishedWork); => void 0;
// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: const forceSync = !disableSchedulerTimeoutInWorkLoop && didTimeout; => const forceSync = false; if (!forceSync) return performWorkOnRootViaSchedulerTask.bind(null, root);
import {
  createRoot,
  flushSync,
  Host,
  React,
  world,
  type HostNode,
} from '../../src/commit-experimental.ts';
import {parseTree, type TreeNode} from '../../src/commit-trees.ts';

/**
 * A gesture shows another state of the app while the finger is down. React leaves the real nodes
 * alone, builds a clone with the other state, and takes it away after the browser has its picture.
 *
 * `V` is a `<ViewTransition>`, `A` a visible and `H` a hidden `<Activity>`, `q` is `p` with another
 * prop and `1` a text. No text changes and no element loses its last child, for the bugs of
 * repros/bugs/commit-gesture-shows-old-content.ts. No `V` is in an `A` that stays visible, whose
 * name stays on the node (react/react#38810).
 */
type Tree = 'p(a1)' | 'p(1a)b' | 'V(a)b' | 'bV(a)' | 'A(a)p(b)' | 'H(a)p(b)' | 'q(b1)';

const limit = 2;
let starts = 0;
let updates = 0;
let base: Tree = 'p(a1)';
/** The tree of the app before the last gesture. */
let previous: Tree = base;
/** The tree that the gesture shows. */
let target: Tree | null = null;
const first: Tree = base;
let end: (() => void) | null = null;
let timeline: {offset: number; [name: string]: unknown} = {offset: 0};
let problem = '';
/** Whether the gesture has shown its tree. */
let hasShown = false;
/** The insertion effects that have run and have not been cleaned up, by the kind of the node. */
let inserted: Array<string> = [];

const Leaf = ({type}: {type: string}) => {
  React.useInsertionEffect(() => {
    inserted = [...inserted, type].sort();
    return () => {
      const index = inserted.indexOf(type);
      if (index === -1) problem = `The effect of ${type} is cleaned up twice`;
      inserted = inserted.filter((_, other) => other !== index);
    };
  }, [type]);
  return React.createElement(type);
};
const toElements = (nodes: ReadonlyArray<TreeNode>): Array<unknown> =>
  nodes.map(({type, children}) => {
    const inner = children.length === 0 ? undefined : toElements(children);
    if (type === '1') return type;
    if (type === 'V') return React.createElement(React.ViewTransition, {key: type}, inner);
    if (type === 'A' || type === 'H') {
      return React.createElement(
        React.Activity,
        {key: 'activity', mode: type === 'H' ? 'hidden' : 'visible'},
        inner,
      );
    }
    if (type === 'p' || type === 'q') {
      return React.createElement('p', {key: 'p', value: type}, inner);
    }
    return React.createElement(Leaf, {key: type, type});
  });

let setTree: (tree: Tree) => void = () => {};
let swipe: (tree: Tree) => void = () => {};
const App = () => {
  const [tree, set] = React.useState(base);
  const [shown, setShown] = React.useOptimistic(tree);
  setTree = set;
  swipe = setShown;
  return toElements(parseTree(shown));
};
Host.host.animates = true;
const root = createRoot();
flushSync(() => root.render(React.createElement(App)));
world.settle();

/** The visible nodes, in the notation of the trees without `V`, `A` and `H`. */
const print = (nodes: ReadonlyArray<HostNode>): string =>
  nodes
    .filter(node => !node.hidden)
    .map(node => {
      const children = print(node.children);
      const name = node.text ?? node.value ?? node.type;
      return children === '' ? name : `${name}(${children})`;
    })
    .join('');
const printTree = (nodes: ReadonlyArray<TreeNode>): string =>
  nodes
    .map(({type, children}) => {
      const inner = printTree(children);
      if (type === 'H') return '';
      if (type === 'V' || type === 'A') return inner;
      return inner === '' ? type : `${type}(${inner})`;
    })
    .join('');

const getNames = (node: HostNode): Array<string> => [
  ...(node.transitionName === undefined ? [] : [node.transitionName]),
  ...node.children.flatMap(getNames),
];

export const start = (tree: Tree) => {
  if (starts === limit || tree === base || end !== null || !isAtRest()) return;
  // A second gesture goes back, or tries the same again. Fewer choices for it keep the states few.
  if (starts === 1 && (target !== 'H(a)p(b)' || updates === 1)) return;
  if (starts === 1 && tree !== 'p(a1)' && tree !== target) return;
  starts++;
  target = tree;
  previous = base;
  hasShown = false;
  timeline = {currentTime: 0, offset: 0, animate: () => () => {}};
  world.event(() => {
    end = React.unstable_startGestureTransition(timeline, () => swipe(tree));
  });
};

const isAtRest = () => world.idle && Host.host.transition === null;

/**
 * The finger goes up: back near the start, or near the end. With `go` the app goes to the page of
 * the gesture in the same event, which is no update while the browser waits for its picture, for
 * the bug of repros/bugs/commit-gesture-leaks-insertion-effects.ts.
 */
export const stop = (how: 'near start' | 'near end' | 'go') => {
  if (end === null) return;
  if (how === 'go' && root.container.clone !== undefined) return;
  if (how !== 'near start') timeline.offset = 100;
  const lift = end;
  end = null;
  world.event(() => {
    if (how === 'go') {
      base = target!;
      React.startTransition(() => setTree(base));
    }
    lift();
  });
};

const look = () => {
  hasShown ||= root.container.clone !== undefined;
};

/** @fair */
export const step = () => {
  if (Host.host.transition !== null) world.event(() => Host.stepTransition());
  look();
};

/** @fair */
export const run = () => {
  world.runTask();
  look();
};

/** Something else changes the app after the gesture. */
export const update = (tree: 'q(b1)') => {
  if (updates === 1 || starts === limit || end !== null || !isAtRest() || tree === base) return;
  updates++;
  base = tree;
  world.event(() => flushSync(() => setTree(tree)));
};

/** The page on the screen, which is the app's, the one before, or that of the last gesture. */
const getScreen = (): Tree | null => {
  const screen = print(root.container.children);
  return (
    [base, target ?? base, previous].find(tree => printTree(parseTree(tree)) === screen) ?? null
  );
};
export const showsAPage = () => getScreen() !== null;

/** The picture is what a plain render of the target has. */
export const showsTheTarget = () => {
  const {clone} = root.container;
  if (clone === undefined) return true;
  return target !== null && print(clone.children) === printTree(parseTree(target));
};

export const cleansUp = () => {
  if (!world.idle || Host.host.transition !== null) return true;
  const leaves = [...base].filter(type => type === 'a' || type === 'b').sort();
  return (
    problem === '' &&
    root.container.clone === undefined &&
    getNames(root.container).length === 0 &&
    [...inserted].sort().join() === leaves.join() &&
    root.errors.length === 0
  );
};

const isAnswered = () => hasShown || end === null;
/**
 * A finger that stays down sees the other state.
 * @leadsTo isAnswered
 */
export const isWaiting = () => end !== null && !hasShown;

/**
 * Nothing is left of a gesture that has ended.
 * @eventuallyAlways
 */
export const finishes = () =>
  world.idle &&
  (end !== null || (Host.host.transition === null && cleansUp() && getScreen() === base));

const isRunning = () => Host.host.transition?.kind === 'gesture';
const getPhase = () => {
  if (end === null) return isRunning() ? 'leaving' : 'idle';
  if (root.container.clone !== undefined) return 'old';
  return isRunning() ? 'playing' : 'waiting';
};
// The model has longer names, since tla-ts mixes up those of one letter in a `.cfg`:
// repros/gaps/isomorphic-one-letter.tla.ts.
const toPage = (tree: Tree | null) => {
  const find = (
    wanted: 'seen' | 'hidden',
    nodes: ReadonlyArray<TreeNode> = parseTree(tree ?? ''),
    state: 'seen' | 'hidden' = 'seen',
  ): Array<string> =>
    nodes.flatMap(({type, children}) => [
      ...(state === wanted && (type === 'a' || type === 'b') ? [`<${type}>`] : []),
      ...find(wanted, children, type === 'H' ? 'hidden' : state),
    ]);
  return {
    look: tree ?? 'unknown',
    parts: new Set(find('seen')),
    hidden: new Set(find('hidden')),
  };
};

/** @refines ./Gestures.tla */
export const refinesGestures = () => ({
  app: toPage(base),
  screen: toPage(getScreen()),
  target: toPage(target ?? first),
  phase: getPhase(),
  // `showsTheTarget` compares what is in it.
  pictures: new Set(root.container.clone === undefined ? [] : [toPage(target)]),
  styled: new Set(inserted.map(type => `<${type}>`)),
});
