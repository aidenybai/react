// @mutant react-server/src/ReactFlightServer.js :: recordUnitReference(running, entryUnit.id); => ;
// @mutant react-client/src/ReactFlightClient.js :: resolvedChunk.status = RESOLVED_LEDGER; => return;
import {Connection, createRequest, React, Server, world} from '../../src/flight-experimental.ts';

/**
 * The totals of two captures, one inside the other, from the server to the
 * client. The components add entries before and after they wait, and both call a
 * cached function that adds some. The response ends when all is there, or early.
 */
const {addToLedger, cache, captureLedgers, createElement, createMaxLedger, createSetLedger} =
  React as any;
type Entry = 'a' | 'b' | 'c' | 'd' | 'shared' | 'sharedLater';
const Tags = createSetLedger();
/** Captured by the outer one only, which gets what is added in the inner one too. */
const Size = createMaxLedger();
const added = new Set<Entry>();
const add = (entry: Entry, size: number): void => {
  added.add(entry);
  addToLedger(Tags, entry);
  addToLedger(Size, size);
};

const resolve: Partial<Record<1 | 2, () => void>> = {};
const gate = (id: 1 | 2) =>
  new Promise<void>(open => {
    resolve[id] = open;
  });
const gates = {1: gate(1), 2: gate(2)};
const isOpen = {1: false, 2: false};

const shared = cache(async () => {
  add('shared', 1);
  await null;
  add('sharedLater', 2);
});
const Inner = async () => {
  add('c', 3);
  await gates[2];
  await shared();
  add('d', 6);
  return 'inner';
};
const Outer = async () => {
  add('a', 5);
  await gates[1];
  await shared();
  add('b', 4);
  const inner = captureLedgers(createElement(Inner), [Tags]);
  return {inner: inner.data, tags: inner.ledgers[0]};
};
const outer = captureLedgers(createElement(Outer), [Tags, Size]);
const request = createRequest({outer: outer.data, tags: outer.ledgers[0], size: outer.ledgers[1]});
(Server.startWork as any)(request);
const client = new Connection(request, 1);
world.event(() => client.drain(1));

let isAborted = false;
export const opens = (id: 1 | 2) => {
  if (isOpen[id]) return;
  isOpen[id] = true;
  resolve[id]?.();
};
export const aborts = () => {
  if (isAborted || client.isEnded) return;
  isAborted = true;
  world.event(() => (Server.abort as any)(request, new Error('aborted')));
};
/** @fair */
export const run = () => {
  world.runMicrotasks();
  world.runTask();
};
/** @fair */
export const drain = () => world.event(() => client.drain(1));

interface Total {
  readonly state: string;
  readonly value: any;
}
const seen = (): {outer?: Total; tags?: Total; size?: Total} => (client.root.value as any) ?? {};
const inner = (): {inner?: Total; tags?: Total} => (seen().outer?.value as any) ?? {};
const arrived = () =>
  new Set([
    ...(seen().outer?.state === 'value' ? ['outer'] : []),
    ...(inner().inner?.state === 'value' ? ['inner'] : []),
  ]);
/** The client's promises are settled some jobs after the end. */
const isRead = () => client.isEnded && client.reader.waiting === 0;

export const totalsWaitForTheEnd = () =>
  client.isEnded ||
  [seen().tags, seen().size, inner().tags].every(
    total => total === undefined || total.state === 'waiting',
  );
const sizes = {a: 5, b: 4, c: 3, d: 6, shared: 1, sharedLater: 2};
export const theInnerSizesCountOutside = () => {
  const {size, tags} = seen();
  if (!isRead() || size === undefined || tags === undefined) return true;
  const outside = [...tags.value].map(entry => sizes[entry as Entry]);
  const inside = [...(inner().tags?.value ?? [])].map(entry => sizes[entry as Entry]);
  return size.value >= Math.max(...outside, ...inside) || outside.length === 0;
};
/**
 * When nothing is left to wait for, or after an abort, the client gets its totals.
 * @leadsTo isRead
 */
export const canEnd = () => (isOpen[1] && isOpen[2]) || isAborted;

/** @refines ./Ledgers.tla */
export const refinesLedgers = () => ({
  added,
  arrived: arrived(),
  ended: isRead(),
  total: {
    outer: (isRead() && seen().tags?.value) || new Set(),
    inner: (isRead() && inner().tags?.value) || new Set(),
  },
});
