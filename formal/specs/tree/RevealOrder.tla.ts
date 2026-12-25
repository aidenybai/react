// @mutant react-reconciler/src/ReactFiberCompleteWork.js :: if (didSuspendAlready) { => if (false) {
import {createRoot, Data, React, world, type HostNode} from '../../src/treeExperimental.ts';

const {createElement} = React;
const rows = [1, 2, 3];
const data = rows.map(() => new Data<number>());

let order = 'none';
let tail = 'none';

const Content = ({row}: {row: number}) =>
  createElement('content', {value: React.use(data[row - 1] as any)});
const root = createRoot();

export const mount = (
  revealOrder: 'forwards' | 'backwards' | 'unstable_legacy-backwards' | 'together' | 'independent',
  tailMode: 'visible' | 'collapsed' | 'hidden',
) => {
  const isInOrder = revealOrder !== 'together' && revealOrder !== 'independent';
  // `tail` is only for a list that has an order.
  if (order !== 'none' || (!isInOrder && tailMode !== 'visible')) return;
  order = revealOrder;
  tail = tailMode;
  world.event(() =>
    root.render(
      createElement(
        React.unstable_SuspenseList,
        {revealOrder, tail: isInOrder ? tail : undefined},
        rows.map(row =>
          createElement(
            React.Suspense,
            {key: row, fallback: createElement('fallback', {value: row})},
            createElement(Content, {row}),
          ),
        ),
      ),
    ),
  );
};

/** Whether React is at work, so that no data comes until it is done. This bounds the states. */
let isRendering = false;

/** Data comes before the first render, and later in any order, one by one or together. */
export const load = (row: 1 | 2 | 3) => {
  if (order === 'none' || isRendering) return;
  data[row - 1].resolve(row);
};

/** @fair */
export const run = () => {
  world.runTask();
  isRendering = world.tasks.length > 0;
};

/** @fair */
export const runTimer = () => {
  if (world.idle) world.runTimer();
};

const select = (type: string) =>
  root.container.children.flatMap((node: HostNode) =>
    node.type === type && !node.hidden ? [node.value as number] : [],
  );

/** Whatever the order of the reveal is, the rows are in their places. */
export const isSorted = () => {
  const all = root.container.children.filter(node => !node.hidden).map(node => node.value);
  if (order === 'backwards') all.reverse();
  return all.every((row, index) => index === 0 || all[index - 1] < row);
};

/** @refines ./RevealOrder.tla */
export const refinesRevealOrder = () => ({
  order,
  tail,
  loaded: new Set(rows.filter(row => data[row - 1].status === 'fulfilled')),
  shown: new Set(select('content')),
  waiting: new Set(select('fallback')),
});
