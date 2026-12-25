// The rows of a SuspenseList, whose data comes in any order while tasks run and the reader pulls.
// Without an order they are plain boundaries, which `Stream` has. `children` is an array:
// https://github.com/react/react/issues/37443 is about other iterables.
// @mutant react-server/src/ReactFizzServer.js :: if (previousRow !== null && previousRow.pendingTasks > 0) { => if (false) {
import {REACT_SUSPENSE_LIST_TYPE} from '../../.source/fizz-text/packages/shared/ReactSymbols.js';
import {Browser, show} from './Browser.ts';
import {Await, Deferred, h, React, Render, world} from './Fizz.ts';

type RevealOrder = 'forwards' | 'backwards' | 'unstable_legacy-backwards' | 'together';

let order: RevealOrder = 'forwards';
let render: Render | undefined;
let shown: Array<number> = [];
let text = '';
/** The output that `text` is about. */
let seen = '';
const problems: Array<string> = [];
const rows = [1, 2, 3];
const waits = rows.map(() => new Deferred());

/** The number of a row in the order in which the rows show. `backwards` writes them in reverse. */
const position = (row: number): number => (order === 'unstable_legacy-backwards' ? 4 - row : row);

const look = () => {
  if (render!.output === seen) return;
  seen = render!.output;
  const browser = new Browser(render!.output, {eager: true});
  problems.push(...browser.problems);
  // What is ready early may come in a hidden element first.
  text = show(browser.document).replace(/<div hidden[^]*?<\/div>/g, '');
  shown = rows.filter(row => text.includes(`<p>row ${row}</p>`)).map(position);
  shown.sort((a, b) => a - b);
};

export const start = (revealOrder: RevealOrder) => {
  if (render !== undefined) return;
  order = revealOrder;
  render = Render.start(
    h(
      'main',
      null,
      h(
        REACT_SUSPENSE_LIST_TYPE,
        {revealOrder, tail: 'visible'},
        rows.map(row =>
          h(
            React.Suspense,
            {key: row, fallback: `wait for ${row}`},
            h(Await, {on: waits[row - 1]}, h('p', null, `row ${row}`)),
          ),
        ),
      ),
    ),
  );
};

export const settle = (row: 1 | 2 | 3) => {
  if (render === undefined || waits[row - 1].isSettled) return;
  waits[row - 1].resolve();
  look();
};

export const run = () => {
  if (render === undefined) return;
  world.runTask();
  look();
};

export const pull = () => {
  if (render === undefined || render.isFlowing || render.ended !== 'open') return;
  render.flow();
  look();
};

export const documentIsWhole = () => problems.length === 0;

/** With all rows there, a stream that is idle and being read has ended with all of them. */
export const nothingIsStuck = () =>
  render === undefined || !world.idle || !render.isFlowing || waits.some(wait => !wait.isSettled);
export const endsWithAllRows = () => {
  if (render?.ended !== 'closed') return true;
  const inOrder = order === 'backwards' ? [3, 2, 1] : rows;
  return text === `<main>${inOrder.map(row => `<p>row ${row}</p>`).join('')}</main>`;
};

/** @refines ./List.tla */
export const refinesList = () => ({
  order: order.endsWith('backwards') ? 'forwards' : order,
  ready: rows.map(row => waits[position(row) - 1].isSettled),
  shown: rows.map(row => shown.includes(row)),
});
