// @mutant react-test-renderer/src/ReactFiberConfigTestHost.js :: const beforeIndex = parentInstance.children.indexOf(beforeChild); => const beforeIndex = parentInstance.children.length;
// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: const forceSync = !disableSchedulerTimeoutInWorkLoop && didTimeout; => const forceSync = false; if ((lanes & 4194048) !== 0) return performWorkOnRootViaSchedulerTask.bind(null, root);
import {world} from '../../src/World.ts';
import {
  createModel,
  print,
  type How,
  readHow,
  type OutputNode,
} from '../../src/commit-renderers.ts';
import * as React from '../../.source/commit-test/packages/react/src/ReactClient.js';
import * as TestRenderer from '../../.source/commit-test/packages/react-test-renderer/src/ReactTestRenderer.js';
import * as Scheduler from '../../.source/commit-test/packages/scheduler/index.js';

/**
 * What `react-test-renderer` tells of a tree: `toJSON`, which leaves hidden nodes out, and `root`.
 */
type Tree = 'p(a1)' | 'bp(1a)';

world.requestPaint = Scheduler.unstable_requestPaint;
let renderer: any;

const toOutput = (json: any): OutputNode =>
  typeof json === 'string'
    ? {type: json, isHidden: false, children: []}
    : {
        type: json.type,
        ...(json.props.value === undefined ? undefined : {value: json.props.value}),
        isHidden: false,
        children: (json.children ?? []).map(toOutput),
      };
const toList = (json: any): ReadonlyArray<any> =>
  json === null ? [] : Array.isArray(json) ? json : [json];
const read = () => toList(renderer.toJSON()).map(toOutput);

const model = createModel(
  {
    React,
    createElement: ({type}, props, children) =>
      /\d/.test(type) ? type : React.createElement(type, props, children),
    render: element => {
      renderer = TestRenderer.create(element as any, undefined as any);
    },
    read,
    isIdle: () => world.idle,
    omitsHidden: true,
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

/**
 * At rest `root`, which walks the components instead of the output, finds the same elements in the
 * same order.
 */
export const findsTheSameNodes = () => {
  if (!world.idle) return true;
  const {root} = renderer;
  const toTree = (instance: any): Array<OutputNode> => {
    if (typeof instance === 'string') return [{type: instance, isHidden: false, children: []}];
    const children = instance.children.flatMap(toTree);
    if (typeof instance.type !== 'string') return children;
    const {value} = instance.props;
    return [
      {
        type: instance.type,
        ...(value === undefined ? undefined : {value}),
        isHidden: false,
        children,
      },
    ];
  };
  const tree = print(toTree(root));
  const output = print(read());
  const all = root.findAll((node: any) => typeof node.type === 'string');
  return (
    // `root` has hidden nodes too, which `toJSON` leaves out.
    (tree === output || tree.endsWith(output)) &&
    root.findAllByType('a').length === all.filter((node: any) => node.type === 'a').length &&
    all.every((node: any) => node.parent === null || node.parent.children.includes(node))
  );
};

/**
 * The work ends, and what the app asked for last stays.
 * @eventuallyAlways
 */
export const finishes = () => world.idle && model.endsWithTheLastUpdate();
