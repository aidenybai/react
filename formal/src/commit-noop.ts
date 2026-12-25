/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** `react-noop-renderer` as React's own tests use it, with its mock of the scheduler. */
import {world} from './World.ts';
import {createModel, type OutputNode} from './commit-renderers.ts';

const toOutput = (node: any): OutputNode => ({
  type: node.type,
  ...(node.type === 'a' ? {value: node.prop} : undefined),
  isHidden: node.hidden,
  children: node.children.map(toOutput),
});

/** The app of `commit-renderers.ts` in a root of `react-noop-renderer`. */
export const createNoop = (React: any, Noop: any, limit: number) => {
  const {_Scheduler: Scheduler} = Noop;
  const root = Noop.createRoot();
  let yieldsInRender = false;
  /** An element whose render can make the mock of the scheduler yield after it. */
  const Leaf = ({type, value}: {type: string; value: number}) => {
    if (yieldsInRender) Scheduler.unstable_requestPaint();
    return React.createElement(type, {prop: value});
  };
  const model = createModel(
    {
      React,
      createElement: ({type}, {key, value}, children) =>
        type === 'p'
          ? React.createElement(type, {key}, children)
          : React.createElement(Leaf, {key, type, value}),
      render: element => root.render(element),
      read: () => root.getChildren().map(toOutput),
      isIdle: () => !Scheduler.unstable_hasPendingWork(),
    },
    limit,
  );
  const isIdle = () => !Scheduler.unstable_hasPendingWork();
  /** Work until React asks for a paint, as it does after a commit, or until a render yields. */
  const flush = (hasYields: boolean = false) => {
    yieldsInRender = hasYields;
    Scheduler.unstable_flushUntilNextPaint();
    yieldsInRender = false;
    world.runMicrotasks();
  };
  model.mount();
  world.runMicrotasks();
  while (!isIdle()) flush();
  return {model, flush, isIdle};
};

/**
 * A thing that a commit has to wait for in a root of `react-noop-renderer`, as it does inside a
 * `<ViewTransition>`. Each update shows the next one.
 */
export const createNoopThings = (React: any, Noop: any) => {
  const {_Scheduler: Scheduler} = Noop;
  const root = Noop.createRoot();
  const App = ({version}: {version: number}) =>
    React.createElement(
      React.Suspense,
      {fallback: React.createElement('fallback')},
      React.createElement(
        React.ViewTransition,
        null,
        React.createElement('suspensey-thing', {src: `${version}`}),
      ),
    );
  const isIdle = () => !Scheduler.unstable_hasPendingWork();
  const flush = () => {
    Scheduler.unstable_flushUntilNextPaint();
    world.runMicrotasks();
  };
  const load = (version: number) => {
    Noop.resolveSuspenseyThing(`${version}`);
    world.runMicrotasks();
  };
  const update = (version: number, priority: 'transition' | 'sync') => {
    const render = () => root.render(React.createElement(App, {version}));
    if (priority === 'sync') Noop.flushSync(render);
    else React.startTransition(render);
    world.runMicrotasks();
  };
  /** The version that the user sees, or null for the fallback. */
  const read = (): number | null => {
    const [shown] = root.getChildren().filter((node: any) => !node.hidden);
    return shown.type === 'fallback' ? null : Number(shown.prop ?? shown.src);
  };
  return {isIdle, flush, load, update, read, root};
};
