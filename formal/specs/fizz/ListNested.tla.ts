// A SuspenseList in a row of a SuspenseList, for each pair of orders. The rows of the inner list, and the
// row that comes after it, get their data in any order.
// `onAllReady` is left out: ../../repros/bugs/fizz-list-all-ready-twice.ts.
// The nested list is the first row, and an outer `together` has an independent one:
// ../../repros/bugs/fizz-list-nested-order.ts.
// The reader has room: ../../repros/bugs/fizz-list-together-slow-reader.ts.
// @mutant react-server/src/ReactFizzServer.js :: newRow.next = prevRow; => newRow.next = null;
import {REACT_SUSPENSE_LIST_TYPE} from '../../.source/fizz-text/packages/shared/ReactSymbols.js';
import {Browser, show} from './Browser.ts';
import {Await, Deferred, h, React, Render, world} from './Fizz.ts';

type Order = 'forwards' | 'backwards' | 'together' | 'independent';
type Row = 'first' | 'second' | 'last';

const rows: ReadonlyArray<Row> = ['first', 'second', 'last'];
const waits = {first: new Deferred(), second: new Deferred(), last: new Deferred()};
let outer: Order = 'independent';
let inner: Order = 'independent';
let render: Render | undefined;
let shown: Array<Row> = [];
let text = '';
/** The output that `text` is about. */
let seen = '';
const problems: Array<string> = [];

const list = (key: string, revealOrder: Order, children: Array<any>): any => {
  const isOrdered = revealOrder === 'forwards' || revealOrder === 'backwards';
  const props = {key, revealOrder, tail: isOrdered ? 'visible' : undefined};
  return h(REACT_SUSPENSE_LIST_TYPE, props, children);
};
const boundary = (row: Row): any =>
  h(
    React.Suspense,
    {key: row, fallback: `wait for ${row}`},
    h(Await, {on: waits[row]}, h('p', null, row)),
  );

const look = () => {
  if (render!.output === seen) return;
  seen = render!.output;
  const browser = new Browser(render!.output, {eager: true});
  problems.push(...browser.problems);
  text = show(browser.document).replace(/<div hidden[^]*?<\/div>/g, '');
  shown = rows.filter(row => text.includes(`<p>${row}</p>`));
};

export const start = (outerOrder: Order, innerOrder: Order) => {
  if (render !== undefined) return;
  // An outer list without an order adds nothing to what `List` shows of the inner one.
  if (outerOrder === 'independent' && innerOrder !== 'forwards') return;
  outer = outerOrder;
  inner = innerOrder;
  const nested = list('inner', inner, [boundary('first'), boundary('second')]);
  render = Render.start(h('main', null, list('outer', outer, [nested, boundary('last')])));
  render.flow();
};

export const settle = (row: Row) => {
  if (render === undefined || waits[row].isSettled) return;
  waits[row].resolve();
  look();
};

export const run = () => {
  if (render === undefined) return;
  // `List` runs one task at a time.
  world.settle();
  look();
};

export const documentIsWhole = () => problems.length === 0 && render?.problems.length !== 1;

/** A row that has its data waits only for a row that its lists put before it. */
export const nothingIsStuck = () =>
  render === undefined ||
  !world.idle ||
  rows.some(row => !waits[row].isSettled) ||
  (render.ended === 'closed' && shown.length === 3);

/** `backwards` puts the first child at the bottom, and shows it first too. */
const normalize = (order: Order) => (order === 'backwards' ? 'forwards' : order);

/** @refines ./ListNested.tla */
export const refinesListNested = () => ({
  // ../../repros/bugs/fizz-list-nested-order.ts
  outer: outer === 'together' && inner !== 'independent' ? 'independent' : normalize(outer),
  inner: normalize(inner),
  ready: rows.map(row => waits[row].isSettled),
  shown: rows.map(row => shown.includes(row)),
});
