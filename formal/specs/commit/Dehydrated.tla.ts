// @mutant react-reconciler/src/ReactFiberBeginWork.js :: attemptHydrationAtLane !== suspenseState.retryLane => false
// @mutant react-reconciler/src/ReactFiberCommitWork.js :: registerSuspenseInstanceRetry(dehydrated, retry); => void 0;
import {
  flushSync,
  Host,
  hydrateRoot,
  React,
  show,
  world,
  type HostNode,
} from '../../src/commit-stable.ts';

/**
 * A `<Suspense>` inside another, from a server that still streams both. `observe` takes what the
 * commits do one at a time.
 */
type Server = 'pending' | 'done' | 'failed';
type Client = 'dehydrated' | 'hydrated' | 'client';
type Boundary = 1 | 2;
interface Commit {
  mounted: Array<{boundary: Boundary; client: Client}>;
  version: number | null;
}

const boundaries: ReadonlyArray<Boundary> = [1, 2];
const names = {1: 'outer', 2: 'inner'} as const;
const limit = 2;

const server: Record<Boundary, Server> = {1: 'pending', 2: 'pending'};
let client: Record<Boundary, Client> = {1: 'dehydrated', 2: 'dehydrated'};
let wanted = 0;
let applied = 0;
/** The boundaries that an update found without their HTML. */
let late: ReadonlySet<Boundary> = new Set();
let commits: Array<Commit> = [];
let hasUnmounted = false;

Host.host.afterCommit = () => commits.push({mounted: [], version: null});
const last = () => commits[commits.length - 1];

const Content = ({boundary, version}: {boundary: Boundary; version: number}) => {
  const ref = React.useRef(null);
  React.useLayoutEffect(() => {
    last().mounted.push({boundary, client: ref.current.server ? 'hydrated' : 'client'});
    return () => {
      hasUnmounted = true;
    };
  }, []);
  return React.createElement(names[boundary], {ref, value: version});
};
let setVersion: (version: number) => void = () => {};
const App = () => {
  const [version, set] = React.useState(0);
  setVersion = set;
  React.useLayoutEffect(() => {
    if (version !== 0) last().version = version;
  }, [version]);
  const fallback = React.createElement('wait');
  return React.createElement(
    React.Suspense,
    {fallback},
    React.createElement(Content, {boundary: 1, version}),
    React.createElement(
      React.Suspense,
      {fallback},
      React.createElement(Content, {boundary: 2, version}),
    ),
  );
};

/** The server's boundary, with its fallback. */
const createBoundary = (): HostNode =>
  Host.createServerNode('suspense', {state: 'pending'}, [
    Host.createServerNode('element', {type: 'wait'}, []),
  ]);
const inner = createBoundary();
const outer = createBoundary();
/** Puts the content in the place of the fallback, as the script of React DOM does. */
const setContent = (node: HostNode, children: Array<HostNode>) => {
  node.children.length = 0;
  for (const child of children) Host.appendInitialChild(node, child);
};

const root = hydrateRoot([outer], React.createElement(App));
flushSync(() => {});
while (!world.idle) world.runTask();
commits = [];

const isBusy = () => commits.length > 0;

/**
 * The server ends each boundary at some time.
 * @fair
 */
export const finish = (boundary: Boundary, result: 'done' | 'failed') => {
  if (isBusy() || server[boundary] !== 'pending' || client[boundary] !== 'dehydrated') return;
  server[boundary] = result;
  const node = boundary === 1 ? outer : inner;
  node.state = result === 'done' ? 'done' : 'fallback';
  if (result === 'done') {
    const content = Host.createServerNode('element', {type: names[boundary], value: 0}, []);
    setContent(node, boundary === 1 ? [content, inner] : [content]);
  }
  if (node.retry !== undefined) world.event(node.retry);
};

// One task may yield early, which keeps the states few.
world.yields = 1;

let isUrgent = false;
/** A sync update is the last one: after it no lane is left that it could overtake. */
export const update = (priority: 'sync' | 'transition') => {
  if (isBusy() || wanted === limit || isUrgent) return;
  isUrgent = priority === 'sync';
  wanted++;
  late = new Set([
    ...late,
    ...boundaries.filter(
      boundary => client[boundary] === 'dehydrated' && server[boundary] !== 'done',
    ),
  ]);
  const set = () => setVersion(wanted);
  world.event(() => (priority === 'sync' ? flushSync(set) : React.startTransition(set)));
};

/** @fair */
export const run = () => {
  if (!isBusy()) world.runTask();
};

/** Hydration that yields before the first update. */
export const runUntilPaint = () => {
  if (!isBusy() && wanted === 0) world.runTask(0, 6);
};

/** @fair */
export const observe = () => {
  const commit = commits.shift();
  if (commit === undefined) return;
  client = {...client};
  for (const mount of commit.mounted) client[mount.boundary] = mount.client;
  if (commit.version !== null) applied = commit.version;
};

/** What has to be on the screen in the state of the spec. */
const expectScreen = (): string => {
  const see = (boundary: Boundary): string => {
    const isDehydrated = client[boundary] === 'dehydrated';
    if (isDehydrated && server[boundary] !== 'done') return '<wait></wait>';
    const version = isDehydrated ? 0 : applied;
    const name = names[boundary];
    return `<${name} ${version}></${name}>${boundary === 1 ? see(2) : ''}`;
  };
  return see(1);
};

export const showsTheScreen = () =>
  isBusy() || show(root.container).replace(/<\/?suspense>/g, '') === expectScreen();

/** React waits for the server only. */
export const hydratesWhatIsDone = () =>
  !world.idle ||
  isBusy() ||
  boundaries.every(
    boundary =>
      client[boundary] !== 'dehydrated' ||
      server[boundary] === 'pending' ||
      server[1] === 'pending',
  );

export const mountsOnce = () => !hasUnmounted;

/** A boundary that the server failed is reported, and nothing else is. */
export const reportsFailures = () =>
  root.errors.every(error => error.kind === 'recoverable') &&
  (root.errors.length === 0 || boundaries.some(boundary => server[boundary] === 'failed'));

/** @refines ./Dehydrated.tla */
export const refinesDehydrated = () => ({
  server: [server[1], server[2]],
  client: [client[1], client[2]],
  wanted,
  applied,
  late,
});
