// @mutant react-reconciler/src/ReactFiberFragmentInstance.js :: deleteChildFromFragmentInstance(fiber.stateNode, fragmentInstance); => void 0;
// @mutant react-reconciler/src/ReactFiberFragmentInstance.js :: fiber.alternate !== null || => fiber.alternate === null ||
// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: const forceSync = !disableSchedulerTimeoutInWorkLoop && didTimeout; => const forceSync = false; if (!forceSync) return performWorkOnRootViaSchedulerTask.bind(null, root);
import {createRoot, flushSync, Host, React, world, type HostNode} from '../../src/commit-stable.ts';
import {parseTree, type TreeNode} from '../../src/commit-trees.ts';

/**
 * What a ref to a `<Fragment>` tells. `F` and `G` are fragments with a ref, `p` an element and `C` a
 * component. A fragment has the host nodes under it that are in no other host node of it, and an
 * event listener that it got stays on exactly those. `observe` takes what React tells the fragments
 * one at a time.
 */
type Tree =
  | 'p(F(aG(b)))'
  | 'p(F(G(ba)))'
  | 'p(F(p(a)G(C(b))))'
  | 'p(F(b)G(a))'
  | 'p(cF(a))'
  | 'p(F(G()))';

const limit = 2;
let updates = 0;
let hasListened = false;
let tree: Tree = 'p(F(aG(b)))';
let problem = '';
const instances: Record<string, any> = {F: null, G: null};

const attach = (name: string) => (instance: any) => {
  if ((instance === null) === (instances[name] === null)) problem = `${name} attached twice`;
  instances[name] = instance;
};
const refs = {F: attach('F'), G: attach('G')};
const Wrapper = ({children}: {children: unknown}) => children;
const toElements = (nodes: ReadonlyArray<TreeNode>): Array<unknown> =>
  nodes.map(({type, children}) => {
    const inner = toElements(children);
    if (type === 'F' || type === 'G') {
      return React.createElement(React.Fragment, {key: type, ref: refs[type]}, inner);
    }
    return type === 'C'
      ? React.createElement(Wrapper, {key: type}, inner)
      : React.createElement(type, {key: type}, inner);
  });

/** The tree that React has rendered last. */
let rendered: Tree = tree;
const App = () => {
  rendered = tree;
  return toElements(parseTree(tree));
};

type Name = 'F' | 'G';
type Child = 'a' | 'b' | 'c' | 'p';
/** A node that React makes again has the same type and another number. */
type Key = `${Child}${number}`;
type Listeners = Readonly<Record<Name, ReadonlyArray<Key>>>;
type Event = {type: 'commit'; tree: Tree} | {type: 'attach' | 'detach'; name: Name; node: Key};
let events: Array<Event> = [];
const nodes: Array<HostNode> = [];
const toKey = (node: HostNode): Key => {
  if (!nodes.includes(node)) nodes.push(node);
  return `${node.type as Child}${nodes.indexOf(node)}`;
};
Host.host.beforeCommit = () => {
  events.push({type: 'commit', tree: rendered});
};
// What React tells a fragment. A node that is told twice, or not at all, is an event more or less.
Host.host.log = {
  push: (entry: {call: string; instance: any; child: HostNode}) => {
    if (entry.call !== 'attach' && entry.call !== 'detach') return;
    const {key} = entry.instance.fiber;
    events.push({type: entry.call, name: key, node: toKey(entry.child)});
  },
};

const root = createRoot();
const render = () => root.render(React.createElement(App));
flushSync(render);
world.settle();
events = [];

export const update = (next: Tree, priority: 'sync' | 'transition') => {
  if (updates === limit || next === tree || events.length > 0) return;
  // An urgent update matters when it interrupts another one.
  if (updates === 0 && priority === 'sync') return;
  updates++;
  tree = next;
  world.event(() => (priority === 'sync' ? flushSync(render) : React.startTransition(render)));
};

/** The state of the model, which the events of a commit lead to. */
let committed: Tree = tree;
let listening: ReadonlyArray<Name> = [];
let heard: Listeners = {F: [], G: []};
let pending: ReadonlyArray<readonly [Name, Key]> = [];

/** `addEventListener` of the fragments that are there. */
export const listen = (names: 'F' | 'G' | 'FG') => {
  if (hasListened || !world.idle || events.length > 0) return;
  hasListened = true;
  for (const name of [...names] as Array<Name>) {
    if (instances[name] === null) continue;
    Host.listenToFragment(instances[name]);
    listening = [...listening, name];
    heard = {...heard, [name]: instances[name].attached.map(toKey)};
  }
};

/** @fair */
export const run = () => {
  if (events.length === 0) world.runTask();
};

/** The names around a fragment. One with the same path in two trees stays, and others are new. */
const getPath = (name: Name, tree: string): string | null => {
  const visit = (nodes: ReadonlyArray<TreeNode>, path: string): string | null => {
    for (const node of nodes) {
      const found = node.type === name ? path : visit(node.children, path + node.type);
      if (found !== null) return found;
    }
    return null;
  };
  return visit(parseTree(tree), '');
};

/** @fair */
export const observe = () => {
  const event = events.shift();
  if (event === undefined) return;
  if (event.type === 'commit') {
    const before = committed;
    committed = event.tree;
    listening = listening.filter(name => getPath(name, before) === getPath(name, committed));
    const end = events.findIndex(({type}) => type === 'commit');
    pending = events
      .slice(0, end === -1 ? events.length : end)
      .flatMap(other => (other.type === 'detach' ? [[other.name, other.node] as const] : []));
    return;
  }
  const {type, name, node} = event;
  const others = heard[name].filter(other => other !== node);
  heard = {...heard, [name]: type === 'attach' ? [...others, node] : others};
  if (type === 'detach') {
    pending = pending.filter(([first, second]) => first !== name || second !== node);
  }
};

/** The types of the host nodes that a fragment of the tree has, or null without the fragment. */
const getChildren = (
  name: string,
  nodes: ReadonlyArray<TreeNode> = parseTree(tree),
): Array<string> | null => {
  const flatten = (inner: ReadonlyArray<TreeNode>): Array<string> =>
    inner.flatMap(node => (/[FGC]/.test(node.type) ? flatten(node.children) : [node.type]));
  for (const node of nodes) {
    const found = node.type === name ? flatten(node.children) : getChildren(name, node.children);
    if (found !== null) return found;
  }
  return null;
};
const getTypes = (nodes: ReadonlyArray<HostNode>) => nodes.map(node => node.type);

const holds = (check: (instance: any, children: ReadonlyArray<string>) => boolean) =>
  !world.idle ||
  ['F', 'G'].every(name => {
    const children = getChildren(name);
    const instance = instances[name];
    return children === null ? instance === null : instance !== null && check(instance, children);
  });

export const attachesTheRefs = () => problem === '' && holds(() => true);

/** In the order of the page. */
export const findsTheChildren = () =>
  holds(
    (instance, children) =>
      getTypes(Host.getFragmentChildren(instance)).join() === children.join() &&
      Host.getFragmentParent(instance).type === 'p',
  );

export const keepsTheListeners = () =>
  holds(
    (instance, children) =>
      getTypes(instance.attached).sort().join() ===
      (instance.listens ? [...children].sort().join() : ''),
  );

/**
 * The work ends, and what the app asked for last stays.
 * @eventuallyAlways
 */
export const finishes = () =>
  world.idle && events.length === 0 && findsTheChildren() && keepsTheListeners();

// The model has longer names, since tla-ts mixes up those of one letter in a `.cfg`:
// repros/gaps/isomorphic-one-letter.tla.ts.
const toNames = (names: ReadonlyArray<string>) => new Set(names.map(name => `<${name}>`));

/** @refines ./FragmentInstances.tla */
export const refinesFragmentInstances = () => {
  const nodes = parseTree(committed);
  const find = (child: Child) =>
    toNames(['F', 'G'].filter(name => getChildren(name, nodes)?.includes(child)));
  return {
    inside: {'<a>': find('a'), '<b>': find('b'), '<c>': find('c'), '<p>': find('p')},
    mounted: toNames((['F', 'G'] as const).filter(name => getPath(name, committed) !== null)),
    listening: toNames(listening),
    heard: {'<F>': toNames(heard.F.map(key => key[0])), '<G>': toNames(heard.G.map(key => key[0]))},
    stale: new Set(pending.map(([name, key]) => [`<${name}>`, `<${key[0]}>`] as const)),
  };
};
