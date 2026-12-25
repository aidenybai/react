// @mutant react-client/src/ReactFlightClient.js :: unit.nextDirty = ledgers.dirtyUnits; => unit.nextDirty = null;
// @mutant react-server/src/ReactFlightLedgers.js :: if (capturedLedgers !== null && capturedLedgers.indexOf(type) !== -1) { => if (false) {
// @mutant react-client/src/ReactFlightClient.js :: resolvedChunk.status = RESOLVED_LEDGER; => return;
import {Client, createResponse, createWriter} from '../../src/flight-experimental.ts';
import {isSame, Reader} from '../../src/flight-reader.ts';
import {readLedgerTotal} from '../../.source/flight-client-experimental/packages/react-server/src/ReactFlightLedgers.js';

/**
 * The totals of ledgers on the client. The rows describe units of work: which
 * unit started which, what each has added, which totals it captures, and whose
 * results it reuses. A total has what was added by the units that capture it,
 * by the work that they started, except below another capture of the same
 * ledger, and by everything that these reuse. A server that forwards a response
 * can read a total at any time, and gets that of the rows so far. The code only
 * looks at what changed since, and here it is compared with the definition.
 */
/** The code for `bit` is as for `mask`, and for `max` as for `min`. */
type Kind = 'mask' | 'min' | 'set';
let kind!: Kind;
const code: Record<Kind, number> = {mask: 1, min: 2, set: 4};

interface Unit {
  readonly children: Array<number>;
  readonly added: Array<number>;
  readonly reused: Array<number>;
  /** The totals that it captures, which are all of one ledger here. */
  captures: Array<number>;
}
const units: Record<number, Unit> = {};
const nothing: Unit = {children: [], added: [], reused: [], captures: []};
const unit = (id: number): Unit => units[id] ?? nothing;
/** A unit exists from its declaration, or from its first reuse. */
const create = (id: number): void => {
  units[id] ??= {children: [], added: [], reused: [], captures: []};
};

const response = createResponse();
const write = createWriter(response);
const declare = (id: number, creator: number | null, captures: Array<number>): void => {
  create(id);
  units[id].captures = captures;
  if (creator !== null) unit(creator).children.push(id);
  const totals = captures.map(total => `"${total}"`).join();
  write(`${id}:Q[${creator === null ? null : `"${creator}"`},[${totals}]]\n`);
};
const add = (id: number, entry: number): void => {
  unit(id).added.push(entry);
  const delta = kind === 'set' ? `[${entry}]` : `${entry}`;
  write(`${id}:Z["1",${delta}]\n`);
};
const reuse = (id: number, target: number): void => {
  unit(id).reused.push(target);
  create(target);
  write(`${id}:F["${target}"]\n`);
};

// The ledger, two totals of it, the unit that captures the first, and one that it started.
write(`1:K${code[kind]}\n2:Y1\n3:Y1\n`);
declare(4, null, [2]);
declare(5, 4, []);

/** A server declares a unit before what it adds. A reuse can come before its target. */
const rows = {
  inner: {after: [], send: () => declare(6, 5, [3])},
  leaf: {after: ['inner'], send: () => declare(7, 6, [])},
  outerAdds: {after: [], send: () => add(5, 4)},
  leafAdds: {after: ['leaf'], send: () => add(7, 2)},
  leafAddsMore: {after: ['leafAdds'], send: () => add(7, 9)},
  reuse: {after: [], send: () => reuse(5, 7)},
  cycle: {after: ['leaf'], send: () => reuse(7, 5)},
} as const;
type Row = keyof typeof rows;
const sent: Array<Row> = [];
/** Bounds for the model. */
const most = {rows: 4, reads: 2};
let reads = 0;

const expected = (total: number): unknown => {
  const reached: Array<number> = [];
  const visit = (id: number): void => {
    if (reached.includes(id)) return;
    reached.push(id);
    unit(id).reused.forEach(visit);
    unit(id)
      .children.filter(child => unit(child).captures.length === 0)
      .forEach(visit);
  };
  Object.keys(units)
    .map(Number)
    .filter(id => unit(id).captures.includes(total))
    .forEach(visit);
  const added = reached.flatMap(id => unit(id).added);
  if (kind === 'mask') return added.reduce((all, entry) => all | entry, 0);
  if (kind === 'set') return new Set(added.sort());
  return added.length === 0 ? undefined : Math.min(...added);
};
const isRight = (value: unknown, total: number): boolean =>
  isSame(value instanceof Set ? new Set([...value].sort()) : value, expected(total));

const total = (id: number): any => (Client.decodeModelString as any)(response, {}, '', `$y${id}`);
const reader = new Reader();
/** The first total has a reader from the start, and the other one gets it in the end. */
const first: any = reader.read(total(2));
let second: any = undefined;
let isClosed = false;
let readsAreRight = true;

export const send = (row: Row) => {
  if (isClosed || sent.length === most.rows || sent.includes(row)) return;
  if (!rows[row].after.every(other => sent.includes(other))) return;
  sent.push(row);
  rows[row].send();
};
/** What a server does to forward a total to another response. */
export const forward = (id: 2 | 3) => {
  if (isClosed || reads === most.reads) return;
  reads++;
  const {state} = (readLedgerTotal as any)(total(id).total);
  if (!isRight(state === null ? undefined : state, id)) readsAreRight = false;
};
/** @fair */
export const close = () => {
  if (isClosed) return;
  isClosed = true;
  (Client.close as any)(response);
  second = reader.read(total(3));
};

export const readsHaveTheRowsSoFar = () => readsAreRight;
export const waitsForTheEnd = () => isClosed || first.state === 'waiting';
export const totalsAreComplete = () =>
  !isClosed ||
  reader.waiting > 0 ||
  (first.state === 'value' &&
    second.state === 'value' &&
    isRight(first.value, 2) &&
    isRight(second.value, 3));
/** @eventuallyAlways */
export const arrives = () => isClosed && reader.waiting === 0;
