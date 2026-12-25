// @mutant react-reconciler/src/ReactFiberCommitEffects.js :: ref.current = null; => void 0;
// @mutant react-reconciler/src/ReactFiberCommitEffects.js :: if (typeof refCleanup === 'function') { => if (false) {
// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: const forceSync = !disableSchedulerTimeoutInWorkLoop && didTimeout; => const forceSync = false; if (!forceSync) return performWorkOnRootViaSchedulerTask.bind(null, root);
import {createRoot, flushSync, Host, React, world, type HostNode} from '../../src/commit-stable.ts';

/**
 * Two nodes and three refs: an object, a function, and a function that returns a cleanup. The first
 * node is inside an `<Activity>`. `observe` takes what happens to the refs one at a time.
 */
type RefName = 'object' | 'plain' | 'cleanup';
type Owned = RefName | 'none';
type Event =
  | {type: 'commit'; wanted: [Owned, Owned]}
  | {type: 'attach' | 'detach'; ref: RefName; node: number};

const limit = 2;
let updates = 0;
let events: Array<Event> = [];
let props: {owned: [Owned, Owned]; isHidden: boolean; order: 'ab' | 'ba'} = {
  owned: ['none', 'none'],
  isHidden: false,
  order: 'ab',
};
/** What the refs hold, to find the node that a ref leaves. */
const holds: Record<RefName, number> = {object: 0, plain: 0, cleanup: 0};

const set = (ref: RefName, instance: HostNode | null) => {
  if (instance === null) events.push({type: 'detach', ref, node: holds[ref]});
  holds[ref] = instance === null ? 0 : instance.type === 'a' ? 1 : 2;
  if (instance !== null) events.push({type: 'attach', ref, node: holds[ref]});
};
let isCleanupCalledWithNull = false;
const refs = {
  object: {
    get current() {
      return null;
    },
    set current(instance: HostNode | null) {
      set('object', instance);
    },
  },
  plain: (instance: HostNode | null) => {
    set('plain', instance);
  },
  cleanup: (instance: HostNode | null) => {
    if (instance === null) {
      isCleanupCalledWithNull = true;
      return;
    }
    set('cleanup', instance);
    return () => set('cleanup', null);
  },
};
const getRef = (name: Owned) => (name === 'none' ? null : refs[name]);

const App = ({owned, isHidden, order}: typeof props) => {
  const first = React.createElement(
    React.Activity,
    {key: 'a', mode: isHidden ? 'hidden' : 'visible'},
    React.createElement('a', {ref: getRef(owned[0]), value: owned[0]}),
  );
  const second = React.createElement('b', {key: 'b', ref: getRef(owned[1]), value: owned[1]});
  return order === 'ab' ? [first, second] : [second, first];
};
/** The refs of the nodes that are on the screen. */
const readWanted = (container: HostNode): [Owned, Owned] => {
  const read = (type: string): Owned => {
    const node = container.children.find(child => child.type === type);
    return node === undefined || node.hidden ? 'none' : node.value;
  };
  return [read('a'), read('b')];
};
let commit: Extract<Event, {type: 'commit'}> | null = null;
Host.host.beforeCommit = (container: HostNode) => {
  commit = {type: 'commit', wanted: readWanted(container)};
  events.push(commit);
};
Host.host.afterCommit = (container: HostNode) => {
  if (commit !== null) commit.wanted = readWanted(container);
  commit = null;
};

const root = createRoot();
const render = () => root.render(React.createElement(App, props));

export const update = (first: Owned, second: Owned, how: 'ab' | 'ba' | 'hidden') => {
  if (updates === limit || events.length > 0 || !world.idle) return;
  if (first === second && first !== 'none') return;
  // The other direction of a move is the same for the refs.
  if (updates === 1 && how === 'ba') return;
  updates++;
  props = {
    owned: [first, second],
    isHidden: how === 'hidden',
    order: how === 'ba' ? 'ba' : 'ab',
  };
  world.event(render);
};

/** @fair */
export const run = () => {
  if (events.length === 0) world.runTask();
};

let wanted: [Owned, Owned] = ['none', 'none'];
let held: [Owned, Owned] = ['none', 'none'];
let current: Record<RefName, number> = {object: 0, plain: 0, cleanup: 0};

/** @fair */
export const observe = () => {
  const event = events.shift();
  if (event === undefined) return;
  if (event.type === 'commit') {
    wanted = event.wanted;
    return;
  }
  const {type, ref, node} = event;
  const isAttach = type === 'attach';
  held = [...held];
  if (node > 0) held[node - 1] = isAttach ? ref : 'none';
  current = {...current, [ref]: isAttach ? node : 0};
};

flushSync(render);
while (events.length > 0) observe();

export const usesTheCleanup = () => !isCleanupCalledWithNull;

export const endsWithTheirNodes = () =>
  !world.idle ||
  events.length > 0 ||
  (['object', 'plain', 'cleanup'] as const).every(
    ref =>
      holds[ref] ===
      (props.owned[1] === ref ? 2 : props.owned[0] === ref && !props.isHidden ? 1 : 0),
  );

/**
 * The work ends, and the refs hold their nodes.
 * @eventuallyAlways
 */
export const finishes = () => world.idle && events.length === 0 && endsWithTheirNodes();

/** @refines ./Refs.tla */
export const refinesRefs = () => ({wanted, held, current});
