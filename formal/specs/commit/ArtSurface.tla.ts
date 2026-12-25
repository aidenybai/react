// @mutant react-art/src/ReactFiberConfigART.js :: instance._applyProps(instance, newProps, oldProps); => void 0;
// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: const forceSync = !disableSchedulerTimeoutInWorkLoop && didTimeout; => const forceSync = false; if (!forceSync) return performWorkOnRootViaSchedulerTask.bind(null, root);
import {world} from '../../src/World.ts';
import {createModel, type How, readHow, type OutputNode} from '../../src/commit-renderers.ts';
import * as Art from '../../.source/commit-art/formal/host/ArtMode.js';
import * as React from '../../.source/commit-art/packages/react/src/ReactClient.js';
import * as ReactART from '../../.source/commit-art/packages/react-art/src/ReactART.js';
import * as Scheduler from '../../.source/commit-art/packages/scheduler/index.js';

/**
 * The nodes under a `<Surface>` of `react-art`, whose instances have a parent and events but no
 * persistent clones. `p` is a Group, `a` a Shape, `b` a Text and a digit a ClippingRectangle.
 */
type Tree = 'p(a1)b' | 'bp(1a)' | 'p(b)';

world.requestPaint = Scheduler.unstable_requestPaint;
const {art}: any = Art;
const {Surface, Group, Shape, Text, ClippingRectangle}: any = ReactART;
const types: Readonly<Record<string, unknown>> = {
  p: Group,
  a: Shape,
  f: Shape,
  b: Text,
  '1': ClippingRectangle,
};

/** `Surface` is a component of the renderer around it, which is this function here. */
const surface = new Surface({});
// What that renderer keeps for a class component, as far as `react-art` reads it.
surface._reactInternals = {tag: 1, type: Surface, return: null};
const setProps = (props: unknown) => {
  const before = surface.props;
  surface.props = props;
  if (surface._surface === undefined) surface.componentDidMount();
  else surface.componentDidUpdate(before);
};

const toOutput = (node: any): OutputNode => ({
  type: node.title,
  ...(node.drawn === undefined || node.title !== 'a' ? undefined : {value: node.drawn[1]}),
  isHidden: !node.isVisible,
  children: node.nodes.map(toOutput),
});
const model = createModel(
  {
    React,
    createElement: ({type}, {key, value}, children) =>
      React.createElement(
        types[type] as any,
        {
          key,
          title: type,
          ...(type === 'a'
            ? {d: 'M0 0', width: value, onClick: (event: any) => event.clicks.push(value)}
            : undefined),
        },
        type === 'b' ? 'text' : children,
      ),
    render: children => setProps({width: 10, height: 10, children}),
    read: () => surface._surface.nodes.map(toOutput),
    isIdle: () => world.idle,
  },
  2,
);
model.mount();
world.settle();

// One task may yield early, which keeps the states few.
world.yields = 1;

export const update = (tree: Tree, how: Exclude<How, 'visible'>) => {
  model.step(() => world.event(() => model.update(tree, ...readHow(how))));
};

/** @fair */
export const run = () => {
  model.step(() => void world.runTask());
};

export const runUntilPaint = () => {
  model.step(() => void world.runTask(0, 9));
};

export const showsOneUpdate = () => model.showsOneUpdate();
export const endsWithTheLastUpdate = () => model.endsWithTheLastUpdate();

/** A node has the parent that lists it, and ART gets no call that it doesn't allow. */
export const keepsTheParents = () => {
  const isLinked = (parent: any): boolean =>
    parent.nodes.every((node: any) => node.parentNode === parent && isLinked(node));
  return art.problems.length === 0 && isLinked(surface._surface);
};

/** A click runs the handler of the last commit, once. */
export const hearsClicks = () => {
  const find = (parent: any): any =>
    parent.nodes.map((node: any) => (node.title === 'a' ? node : find(node))).find(Boolean);
  const node = find(surface._surface);
  if (node === undefined) return true;
  const clicks: Array<number> = [];
  for (const {type, listener} of node.listeners) {
    if (type === 'click') listener.call(node, {type, clicks});
  }
  return node.listeners.length === 1 && clicks.length === 1 && clicks[0] === node.drawn[1];
};

/**
 * The work ends, and what the app asked for last stays.
 * @eventuallyAlways
 */
export const finishes = () => world.idle && model.endsWithTheLastUpdate();
