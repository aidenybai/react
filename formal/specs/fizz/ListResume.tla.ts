// A prerender of a SuspenseList that a signal stops, and the request that goes on from it.
// The request reads all the time, since no row lets go of the next one before it is written.
// The rows are short: ../../repros/bugs/fizz-list-prerender-hangs.ts. In the ordered lists only what
// shows is right: ../../repros/bugs/fizz-list-resume-hangs.ts.
// @mutant react-server/src/ReactFizzServer.js :: postponedRow.boundaries = null; => postponedRow.next = null;
import {REACT_SUSPENSE_LIST_TYPE} from '../../.source/fizz-text/packages/shared/ReactSymbols.js';
import {Browser, show} from './Browser.ts';
import {Await, Deferred, h, React, Render, world} from './Fizz.ts';

type Order = 'forwards' | 'backwards' | 'together' | 'independent';
type Row = 'first' | 'second';

const rows: ReadonlyArray<Row> = ['first', 'second'];
const waits = {first: new Deferred(), second: new Deferred()};
let order: Order = 'independent';
let element: any;
let render: Render | undefined;
let phase: 'prerender' | 'prelude' | 'resume' = 'prerender';
let sent = '';
let shown: Array<Row> = [];
let isPostponed = false;
/** The rows that the prelude leaves out. */
let left: Array<Row> = [];
const problems: Array<string> = [];

const look = () => {
  const browser = new Browser(sent + render!.output, {eager: true});
  problems.push(...browser.problems);
  const text = show(browser.document).replace(/<div hidden[^]*?<\/div>/g, '');
  shown = rows.filter(row => text.includes(`<p>${row}</p>`));
};

export const start = (revealOrder: Order) => {
  if (render !== undefined) return;
  order = revealOrder;
  const boundaries = rows.map(row =>
    h(React.Suspense, {key: row, fallback: 'wait'}, h(Await, {on: waits[row]}, h('p', null, row))),
  );
  const tail = order.endsWith('wards') ? 'visible' : undefined;
  element = h('main', null, h(REACT_SUSPENSE_LIST_TYPE, {revealOrder, tail}, boundaries));
  render = Render.prerender(element);
};

export const settle = (row: Row) => {
  if (render === undefined || waits[row].isSettled) return;
  waits[row].resolve();
  look();
};

export const run = () => {
  if (render === undefined) return;
  world.runTask();
  look();
};

export const stop = () => {
  if (render === undefined || phase !== 'prerender') return;
  // ../../repros/bugs/fizz-list-together-prelude.ts
  if (order === 'together' && waits.first.isSettled !== waits.second.isSettled) return;
  if (render.count('onAllReady') === 0) render.abort(new Error('stop'));
  world.settle();
  isPostponed = render.postponed !== null;
  render.flow();
  look();
  phase = 'prelude';
  left = rows.filter(row => !shown.includes(row));
};

export const resume = () => {
  if (phase !== 'prelude' || !isPostponed) return;
  phase = 'resume';
  sent = render!.output;
  render = Render.resume(element, render!.postponed);
  render.flow();
  look();
};

export const documentIsWhole = () => problems.length === 0;

export const preludeEnds = () => phase !== 'prelude' || render!.ended === 'closed';

export const nothingIsStuck = () =>
  phase !== 'resume' ||
  order.endsWith('wards') ||
  !world.idle ||
  rows.some(row => !waits[row].isSettled) ||
  (render!.ended === 'closed' && shown.length === 2);

/**
 * In a request, `backwards` goes the other way: ../../repros/bugs/fizz-list-resume-backwards.ts.
 * So only its prelude is in order.
 * @refines ./ListStages.tla
 */
export const refinesListStages = () => ({
  order: order === 'backwards' ? 'independent' : order,
  stage: phase === 'resume' ? 'request' : phase,
  ready: rows.map(row => waits[row].isSettled),
  shown: rows.map(row => shown.includes(row)),
  left: new Set(left.map(row => rows.indexOf(row) + 1)),
});
export const preludeIsInOrder = () =>
  order !== 'backwards' ||
  phase === 'resume' ||
  !shown.includes('second') ||
  shown.includes('first');
