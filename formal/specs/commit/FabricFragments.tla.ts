// @mutant react-native-renderer/src/ReactFiberConfigFabric.js :: publicInstance.reactFragments.delete(fragmentInstance); => void 0;
// @mutant react-native-renderer/src/ReactFiberConfigFabric.js :: this._observers.add(observer); => void 0;
// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: const forceSync = !disableSchedulerTimeoutInWorkLoop && didTimeout; => const forceSync = false; if (!forceSync) return performWorkOnRootViaSchedulerTask.bind(null, root);
import {world} from '../../src/World.ts';
import {parseTree, type TreeNode} from '../../src/commit-trees.ts';
import * as Native from '../../.source/commit-fabric/formal/host/FabricNative.js';
import * as React from '../../.source/commit-fabric/packages/react/src/ReactClient.js';
import * as Fabric from '../../.source/commit-fabric/packages/react-native-renderer/src/ReactFabric.js';

/**
 * Refs to fragments in Fabric. `F` and `G` are fragments with a ref and `p`, `a` and `b` views with
 * one. Each view knows the fragments that it is a child of, and the observer of a fragment sees
 * each view that is there or comes later.
 */
type Tree =
  | 'p(F(aG(b)))'
  | 'p(F(G(ba)))'
  | 'p(F(p(a)b))'
  | 'p(F(b)G(a))'
  | 'p(bF(a))'
  | 'p(F(G()))';

const limit = 2;
const native: any = Native.native;
const surface = 11;
let updates = 0;
let hasObserver = false;
let tree: Tree = 'p(F(aG(b)))';
/**
 * What the refs hold. The fields are private to keep the fibers behind them out of a counterexample,
 * see repros/gaps/commit-shared-counterexample.tla.ts.
 */
class Refs {
  #held: Record<string, any> = {};
  /** The views that React has taken off the screen. */
  #gone: ReadonlyArray<any> = [];
  get(name: string) {
    return this.#held[name];
  }
  set(name: string, instance: any) {
    if (instance === null && !/[FG]/.test(name)) this.#gone = [...this.#gone, this.#held[name]];
    this.#held = {...this.#held, [name]: instance};
  }
  getGone() {
    return this.#gone;
  }
}
const refs = new Refs();
/** The tags of the views that the observer has got. */
let observed: ReadonlyArray<number> = [];
const observer: any = {
  observe: (view: any) => {
    observed = [...observed, view.tag];
  },
  unobserve: (view: any) => {
    observed = observed.filter(tag => tag !== view.tag);
  },
};

const attach = (name: string) => (instance: any) => refs.set(name, instance);
const callbacks: Record<string, (instance: any) => void> = {
  F: attach('F'),
  G: attach('G'),
  a: attach('a'),
  b: attach('b'),
};
const toElements = (nodes: ReadonlyArray<TreeNode>): Array<unknown> =>
  nodes.map(({type, children}) =>
    React.createElement(
      /[FG]/.test(type) ? React.Fragment : type,
      {key: type, ref: callbacks[type]},
      toElements(children),
    ),
  );
const render = () => Fabric.render(toElements(parseTree(tree)) as any, surface, null, true);
Fabric.flushSync(() => void render());
world.runMicrotasks();
world.settle();

export const update = (next: Tree, priority: 'default' | 'transition') => {
  if (updates === limit || next === tree) return;
  updates++;
  tree = next;
  world.event(() => {
    if (priority === 'default') render();
    else React.startTransition(() => void render());
  });
};

/** `observeUsing` of the outer fragment. */
export const observe = () => {
  if (hasObserver || !world.idle || !refs.get('F')) return;
  hasObserver = true;
  refs.get('F').observeUsing(observer);
};

/** @fair */
export const run = () => {
  world.runTask();
};

/** The views that a fragment has, and the fragments that a view is a child of. */
const getParents = (): Record<string, Array<string>> => {
  const parents: Record<string, Array<string>> = {};
  const visit = (nodes: ReadonlyArray<TreeNode>, fragments: Array<string>) => {
    for (const {type, children} of nodes) {
      if (/[FG]/.test(type)) visit(children, [...fragments, type]);
      else {
        parents[type] = fragments;
        visit(children, []);
      }
    }
  };
  visit(parseTree(tree), []);
  return parents;
};

export const knowsItsFragments = () => {
  if (!world.idle) return true;
  const parents = getParents();
  return ['a', 'b'].every(name => {
    const view = refs.get(name);
    if (parents[name] === undefined) return !view;
    const fragments = [...(view.reactFragments ?? [])];
    return (
      fragments.length === parents[name].length &&
      parents[name].every(fragment => fragments.includes(refs.get(fragment)))
    );
  });
};

/** So a view that has gone doesn't keep the fragment in memory. */
export const forgetsItsFragments = () =>
  refs.getGone().every(view => (view.reactFragments?.size ?? 0) === 0);

/** A view that has gone needs no `unobserve`, since no event comes from it. */
export const observesTheViews = () => {
  if (!world.idle || !hasObserver || !refs.get('F')) return true;
  const parents = getParents();
  return ['a', 'b'].every(
    name =>
      parents[name] === undefined ||
      !parents[name].includes('F') ||
      observed.filter(tag => tag === refs.get(name).tag).length === 1,
  );
};

export const keepsCommittedViews = () => native.problems.length === 0;

/**
 * The work ends, and what the app asked for last stays.
 * @eventuallyAlways
 */
export const finishes = () => world.idle && knowsItsFragments();
