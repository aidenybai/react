// @mutant react-server/src/ReactFlightServer.js :: forwarded.emittedEntries = entries.length; => forwarded.emittedEntries = entries.length + 1;
// @mutant react-server/src/ReactFlightServer.js :: if (forwarded.source.graph !== null) { => if (false) {
// @mutant react-server/src/ReactFlightServer.js :: pingedTasks.push(task); => ;
import {
  Client,
  Connection,
  createRequest,
  createResponse,
  createWriter,
  React,
  Server,
  world,
} from '../../src/flight-experimental.ts';
import {isSame, Reader, type Seen} from '../../src/flight-reader.ts';

/**
 * A server that reads a response with captured ledgers and renders what it read
 * into a response of its own. The client of the second one gets the totals that
 * the client of the first one gets, whichever part comes first, and when the
 * first response is complete before the second starts. The total that is there
 * twice is one object.
 */
const {
  addToLedger,
  captureLedgers,
  createElement,
  createMaskLedger,
  createMaxLedger,
  createSetLedger,
} = React as any;
/** The code for a bit is as for a mask, and for a minimum as for a maximum. */
const kinds = {
  mask: [createMaskLedger, 1, 6],
  max: [createMaxLedger, 3, 5],
  set: [createSetLedger, 'before', 'after'],
} as const;
const ledgers = Object.values(kinds).map(([create, before, after]) => ({
  ledger: create(),
  before,
  after,
}));
let open = () => {};
const gate = new Promise<void>(resolve => {
  open = resolve;
});
const Page = async () => {
  ledgers.forEach(({ledger, before}) => addToLedger(ledger, before));
  await gate;
  ledgers.forEach(({ledger, after}) => addToLedger(ledger, after));
  return 'page';
};
const captured = captureLedgers(
  createElement(Page),
  ledgers.map(({ledger}) => ledger),
);
const request = createRequest({data: captured.data, totals: captured.ledgers});
(Server.startWork as any)(request);

/** The server in the middle reads as it gets the bytes, a few writes at a time. */
const middle = createResponse();
const root = (Client.getRoot as any)(middle);
const parse = createWriter(middle);
let hasEnded = false;
const source = {
  room: 3,
  write(chunk: string | Uint8Array): boolean {
    parse(chunk);
    return --this.room > 0;
  },
  end(): void {
    hasEnded = true;
    (Client.close as any)(middle);
  },
  destroy(error: unknown): void {
    hasEnded = true;
    (Client.reportGlobalError as any)(middle, error);
  },
};
let forwarded: any = null;
let client: null | Connection = null;
let isOpen = false;
let isAborted = false;
/** Reads the totals of the first response at its end. */
const reader = new Reader();
let direct: null | Seen = null;

export const opens = () => {
  if (isOpen) return;
  isOpen = true;
  open();
};
/** The second render can start at any time, also at the end. */
export const forwards = () => {
  if (forwarded !== null) return;
  forwarded = createRequest({root, again: root});
  (Server.startWork as any)(forwarded);
  client = new Connection(forwarded, Infinity);
  world.event(() => client?.drain(Infinity));
};
export const abortsTheFirst = () => {
  if (isAborted || hasEnded) return;
  isAborted = true;
  world.event(() => (Server.abort as any)(request, new Error('aborted')));
};
/** @fair */
export const run = () => world.settle();
/** @fair */
export const flows = () => {
  if (hasEnded || request.destination !== null) return;
  source.room = 3;
  world.event(() => (Server.startFlowing as any)(request, source));
};
/** @fair */
export const reads = () => {
  if (hasEnded && direct === null) direct = reader.read(root);
};

const isDone = () =>
  client !== null &&
  client.isEnded &&
  direct !== null &&
  client.reader.waiting + reader.waiting === 0;
export const totalsAreTheSame = () => {
  if (!isDone() || direct?.state !== 'value') return true;
  const {root: first, again}: any = client?.root.value;
  return first === again && isSame((direct.value as any).totals, first.value.totals);
};
export const totalsAreThoseOfThePage = () =>
  !isDone() ||
  isAborted ||
  ledgers.every(({before, after}, index) => {
    const {state, value} = (direct?.value as any).totals[index];
    const all: any = [before, after];
    const expected = [7, Math.max(...all), new Set(all)][index];
    return state === 'value' && isSame(value, expected);
  });
const isForwarded = () => isDone();
/** @leadsTo isForwarded */
export const canEnd = () => forwarded !== null && (isOpen || isAborted);
