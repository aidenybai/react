/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * One app for all renderers. Each renderer keeps its output in another way, by mutation, by clones
 * or as nodes of a canvas. Here is what the output has to be, from the state of the app alone.
 */
import {parseTree, type TreeNode} from './commit-trees.ts';

export type Mode = 'visible' | 'hidden' | 'suspended';
export type Priority = 'default' | 'transition';
/** How an update shows its tree. A transition never commits a tree that is suspended. */
export type How = 'visible' | 'visible transition' | 'hidden transition' | 'suspended';

export const readHow = (how: How): readonly [Mode, Priority] => {
  const [mode, priority = 'default'] = how.split(' ');
  return [mode as Mode, priority as Priority];
};

/** A node of the output of any renderer. */
export interface OutputNode {
  readonly type: string;
  readonly value?: number;
  readonly isHidden: boolean;
  readonly children: ReadonlyArray<OutputNode>;
}

interface State {
  readonly tree: string;
  readonly mode: Mode;
  readonly value: number;
}

export interface Adapter {
  readonly React: any;
  /** An element of the renderer, or a text for a digit. */
  readonly createElement: (node: TreeNode, props: any, children: unknown) => unknown;
  readonly render: (element: unknown) => void;
  readonly read: () => ReadonlyArray<OutputNode>;
  readonly isIdle: () => boolean;
  /** Whether `read` leaves the hidden nodes out. */
  readonly omitsHidden?: boolean;
}

/** `p(a1)`, where each hidden node starts with `-` and `a` ends with the value of the update. */
export const print = (nodes: ReadonlyArray<OutputNode>, withHidden: boolean = true): string =>
  nodes
    .filter(node => withHidden || !node.isHidden)
    .map(node => {
      const children = print(node.children, withHidden);
      const value = node.value === undefined ? '' : `=${node.value}`;
      return `${node.isHidden ? '-' : ''}${node.type}${value}${
        children === '' ? '' : `(${children})`
      }`;
    })
    .join(' ');

const FALLBACK: OutputNode = {type: 'f', isHidden: false, children: []};

export const createModel = (adapter: Adapter, limit: number) => {
  const {React} = adapter;
  const forever = {status: 'pending', then() {}};
  let updates = 0;
  let set: (state: State) => void = () => {};
  let wanted: State = {tree: '', mode: 'visible', value: 0};
  /** The output that a commit may leave from now on, the wanted one last. */
  let possible: Array<string> = [];
  /** The tree that a Suspense boundary has to hide, if a commit has shown it. */
  let shown: State | null = null;

  const toOutput = (
    {tree, value}: State,
    isHidden: boolean,
    nodes: ReadonlyArray<TreeNode> = parseTree(tree),
  ): Array<OutputNode> =>
    nodes.map(node => ({
      type: node.type,
      ...(node.type === 'a' ? {value} : undefined),
      isHidden,
      children: toOutput({tree, value, mode: 'visible'}, false, node.children),
    }));
  const getOutput = (state: State): ReadonlyArray<OutputNode> => {
    if (state.mode !== 'suspended') return toOutput(state, state.mode === 'hidden');
    return [...(shown === null ? [] : toOutput(shown, true)), FALLBACK];
  };

  const toElements = (nodes: ReadonlyArray<TreeNode>, value: number): Array<unknown> =>
    nodes.map(node =>
      adapter.createElement(
        node,
        {key: node.type, ...(node.type === 'a' ? {value} : undefined)},
        node.children.length === 0 ? undefined : toElements(node.children, value),
      ),
    );
  const Suspended = () => React.use(forever);
  const App = () => {
    const [state, setState] = React.useState(wanted);
    set = setState;
    return React.createElement(
      React.Suspense,
      {fallback: adapter.createElement({type: 'f', children: []}, {}, undefined)},
      React.createElement(
        React.Activity,
        {mode: state.mode === 'hidden' ? 'hidden' : 'visible'},
        toElements(parseTree(state.tree), state.value),
      ),
      state.mode === 'suspended' ? React.createElement(Suspended) : null,
    );
  };
  const printVisible = (nodes: ReadonlyArray<OutputNode>) => print(nodes, false);

  return {
    mount: () => adapter.render(React.createElement(App)),

    update: (tree: string, mode: Mode, priority: Priority): boolean => {
      // A transition never hides what is on the screen, so it waits forever for a suspended tree.
      if (updates === limit || (mode === 'suspended' && priority === 'transition')) return false;
      // The first update makes the nodes that the next ones change. The order in which a node moves
      // is the same from either side, so one tree of the two is enough for it.
      if (updates === 0 && tree === 'bp(1a)') return false;
      updates++;
      const before = wanted;
      wanted = {tree, mode, value: updates};
      if (mode === 'suspended') {
        shown = before.mode === 'visible' && adapter.isIdle() ? before : null;
      }
      if (possible.length === 0) possible = [printVisible(getOutput(before))];
      possible.push(printVisible(getOutput(wanted)));
      if (priority === 'transition') React.startTransition(() => set(wanted));
      else set(wanted);
      return true;
    },

    /** Runs a part of an action. The output of an update that is over can't come back after it. */
    step: (run: () => void): void => {
      run();
      // A later update may have the same output, so only what is before the first match is over.
      const index = possible.indexOf(printVisible(adapter.read()));
      if (index > 0) possible = possible.slice(index);
    },

    /** The visible output is that of one update, and never goes back to an earlier one. */
    showsOneUpdate: (): boolean => {
      const visible = printVisible(adapter.read());
      return possible.length === 0 ? visible === '' : possible.includes(visible);
    },

    /** At rest it is the output of the last update, with the hidden nodes too. */
    endsWithTheLastUpdate: (): boolean => {
      if (!adapter.isIdle()) return true;
      const output = adapter.read();
      const isKnown =
        adapter.omitsHidden !== true && (wanted.mode !== 'suspended' || shown !== null);
      return print(output, isKnown) === print(getOutput(wanted), isKnown);
    },
  };
};
