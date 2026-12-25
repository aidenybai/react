// @mutant react-reconciler/src/ReactFiberUnwindWork.js :: popProvider(context, workInProgress); => void 0;
// @mutant react-reconciler/src/ReactFiberUnwindWork.js :: popTreeContext(workInProgress); => void 0;
// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: const forceSync = !disableSchedulerTimeoutInWorkLoop && didTimeout; => const forceSync = false; if ((lanes & 4194048) !== 0) return performWorkOnRootViaSchedulerTask.bind(null, root);
import {
  flushSync,
  Host,
  hydrateRoot,
  React,
  show,
  world,
  type HostNode,
  type Root,
} from '../../src/commit-stable.ts';

/**
 * A component that throws or suspends while a dehydrated boundary hydrates. React leaves the render
 * in the middle, so the contexts, the ids and the place in the server's HTML have to be as before
 * for what comes next. `s` is a `<Suspense>`, `c` an `<Activity>` and `-` no inner boundary.
 */
type Boundary = 's' | 'c';
/** `once` throws in the first attempt only, as code does that tells the server from the client. */
type Failure = 'once' | 'always' | 'suspends';
/** Whether the error boundary is around everything or inside the innermost boundary. */
type Catcher = 'outside' | 'inside';

let root: Root | null = null;
let failure: Failure = 'once';
let catcher: Catcher = 'outside';
let inner: Boundary | '-' = '-';
let version = 0;
let hasThrown = false;
let isLoaded = false;
let html = '';
let serverNodes: Record<string, HostNode> = {};
/** The ids that each component has got. One that changes is a part of the tree that React lost. */
let ids: Readonly<Record<string, ReadonlyArray<string>>> = {q: [], b: []};

const listeners: Array<(value: string) => void> = [];
const resource: any = {
  status: 'pending',
  value: 'text',
  then(listener: (value: string) => void) {
    if (resource.status === 'fulfilled') listener(resource.value);
    else listeners.push(listener);
  },
};
const Context = React.createContext('none');
const Leaf = ({name}: {name: 'q' | 'b'}) => {
  const id = React.useId();
  const context = React.useContext(Context);
  if (name === 'b') {
    if (failure === 'suspends') React.use(resource);
    if (failure === 'always' || (failure === 'once' && !hasThrown)) {
      hasThrown = true;
      throw new Error('A render failed');
    }
  }
  React.useLayoutEffect(() => {
    if (!ids[name].includes(id)) ids = {...ids, [name]: [...ids[name], id]};
  });
  return React.createElement(name, {value: context});
};
class Catch extends React.Component {
  state = {hasFailed: false};
  static getDerivedStateFromError() {
    return {hasFailed: true};
  }
  render() {
    return (this as any).state.hasFailed ? React.createElement('e') : (this as any).props.children;
  }
}
const wrap = (type: Boundary | '-', child: unknown) => {
  if (type === '-') return child;
  return type === 's'
    ? React.createElement(React.Suspense, {fallback: React.createElement('f')}, child)
    : React.createElement(React.Activity, null, child);
};
const createApp = (outer: Boundary) => {
  const leaf = React.createElement(Leaf, {name: 'b'});
  const catching = (child: unknown, place: Catcher) =>
    catcher === place ? React.createElement(Catch, null, child) : child;
  const content = React.createElement(
    Context.Provider,
    {value: `inner${version}`},
    React.createElement('i', null, wrap(inner, catching(leaf, 'inside'))),
  );
  return React.createElement(Context.Provider, {value: `outer${version}`}, [
    React.createElement(
      React.Fragment,
      {key: 'p'},
      catching(React.createElement('p', null, wrap(outer, content)), 'outside'),
    ),
    React.createElement(Leaf, {key: 'q', name: 'q'}),
  ]);
};
let outerBoundary: Boundary = 's';

/** Hydrates another root of the page, and gives the ids of its two components. */
const readNextRoot = (): string => {
  const found: Array<string> = [];
  const Part = ({at}: {at: number}) => {
    found[at] = React.useId();
    return React.createElement('i');
  };
  const parts = [0, 1].map(at => React.createElement(Part, {key: at, at}));
  const nodes = parts.map(() => Host.createServerNode('element', {type: 'i'}, []));
  const next = hydrateRoot(nodes, parts);
  world.settle();
  return [...found, ...next.errors.map(({kind}) => kind)].join();
};
const nextIds = readNextRoot();
let hasNextRoot = false;
let isNextRight = true;

export const hydrate = (outer: Boundary, within: Boundary | '-', how: Failure, place: Catcher) => {
  if (root !== null) return;
  [outerBoundary, inner, failure, catcher] = [outer, within, how, place];
  // Nothing waits for the data of an app that doesn't suspend.
  isLoaded = how !== 'suspends';
  const create = (type: string, children: Array<HostNode>, value: string | null = null) =>
    (serverNodes[type] = Host.createServerNode('element', {type, value}, children));
  const enclose = (type: Boundary | '-', children: Array<HostNode>) => {
    if (type === '-') return children;
    return type === 's'
      ? [Host.createServerNode('suspense', {state: 'done'}, children)]
      : [Host.createServerNode('activity', {}, children)];
  };
  const i = create('i', enclose(within, [create('b', [], 'inner0')]));
  const nodes = [create('p', enclose(outer, [i])), create('q', [], 'outer0')];
  root = hydrateRoot(nodes, createApp(outer));
  html = getScreen();
};

/** Changes the contexts, which reaches the boundaries that are not hydrated. */
export const update = (priority: 'sync' | 'transition') => {
  if (root === null || version === 1 || hasNextRoot) return;
  // Nothing is left to interrupt, so a transition does what an urgent update does.
  if (priority === 'transition' && isDone()) return;
  version++;
  const render = () => root!.render(createApp(outerBoundary));
  world.event(() => (priority === 'sync' ? flushSync(render) : React.startTransition(render)));
};

/** @fair */
export const load = () => {
  if (root === null || isLoaded) return;
  isLoaded = true;
  resource.status = 'fulfilled';
  world.event(() => {
    for (const listener of listeners.splice(0)) listener(resource.value);
  });
};

/** The ids of a root follow from its own place in the page, whatever happened in another root. */
export const hydrateNext = () => {
  if (hasNextRoot || !isDone()) return;
  hasNextRoot = true;
  isNextRight = readNextRoot() === nextIds;
};
export const nextRootHasItsIds = () => isNextRight;

/** @fair */
export const run = () => {
  world.runTask();
};

/** @fair */
export const runTimer = () => {
  if (world.tasks.length === 0) world.runTimer();
};

const getScreen = () => show(root!.container).replace(/<\/?(suspense|activity)>/g, '');
const isDone = () => root !== null && isLoaded && world.idle && world.timers.length === 0;

const isRight = () => {
  const rest = `<q outer${version}></q>`;
  if (failure === 'always' && catcher === 'outside') return getScreen() === `<e></e>${rest}`;
  const leaf = failure === 'always' ? '<e></e>' : `<b inner${version}></b>`;
  return getScreen() === `<p><i>${leaf}</i></p>${rest}`;
};
export const endsAsAClientRender = () => !isDone() || isRight();

/** What suspends keeps the HTML on the screen, and hydrates it later without an error. */
export const waitsWithTheHtml = () =>
  root === null ||
  failure !== 'suspends' ||
  version > 0 ||
  (getScreen() === html && root.errors.length === 0);

const has = (type: string) => {
  const visit = (node: HostNode): boolean =>
    node === serverNodes[type] || node.children.some(visit);
  return visit(root!.container);
};
/** An error costs the HTML of the innermost boundary only. */
export const keepsTheOtherNodes = () => {
  if (!isDone() || version > 0) return true;
  if (failure === 'suspends') return ['p', 'q', 'i', 'b'].every(has);
  if (failure === 'always' && catcher === 'outside') return has('q');
  return has('p') && has('q') && !has('b') && has('i') === (inner !== '-');
};

export const reportsTheError = () => {
  if (root === null) return true;
  const kinds = root.errors.map(({kind}) => kind);
  const caught = kinds.filter(kind => kind === 'caught').length;
  return (
    !kinds.includes('uncaught') &&
    root.errors.every(({error}) => !String((error as Error).message).includes('bug in React')) &&
    caught <= (failure === 'always' ? 1 : 0) &&
    (!isDone() || version > 0 || failure !== 'once' || kinds.join() === 'recoverable')
  );
};

/** The id of a component outside never changes, and nobody else has it. */
export const keepsTheIds = () => ids.q.length <= 1 && ids.b.every(id => !ids.q.includes(id));

/**
 * The work ends, and what the app asked for last stays.
 * @eventuallyAlways
 */
export const finishes = () => root === null || (isDone() && isRight());
