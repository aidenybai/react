// @mutant react-client/src/ReactFlightClient.js :: return buffer[nextReadIndex++]; => return buffer[nextReadIndex];
// @mutant react-client/src/ReactFlightClient.js :: triggerErrorOnChunk(response, buffer[nextWriteIndex++], error); => nextWriteIndex++;
import {createResponse} from '../../src/flight-client.ts';
import {abort, createRequest, Destination, pipe, world} from '../../src/flight-server.ts';

/**
 * An async iterable of two items at most, from the source on the server to a
 * reader on the client, with the bytes delivered at any time.
 *
 * The destination always has room here. A stream that fails while it is full
 * isn't checked.
 */
const limit = 2;
let yielded = 0;
let source: 'open' | 'done' | 'error' = 'open';
let isAborted = false;
let asked = 0;
let got = 0;
let last: 'none' | 'done' | 'error' = 'none';
/** An item that is wrong, out of order, or comes after the end. */
let isWrong = false;

const queue: Array<{value: unknown; done: boolean} | 'error'> = [];
let waiting: null | {resolve: (item: any) => void; reject: (error: unknown) => void} = null;
const give = (item: {value: unknown; done: boolean} | 'error') => {
  if (waiting === null) {
    queue.push(item);
    return;
  }
  const {resolve, reject} = waiting;
  waiting = null;
  if (item === 'error') reject(new Error('failed'));
  else resolve(item);
};
const iterable = {
  [Symbol.asyncIterator]: () => ({
    next: () =>
      new Promise((resolve, reject) => {
        waiting = {resolve, reject};
        const item = queue.shift();
        if (item !== undefined) give(item);
      }),
  }),
};

const destination = new Destination();
const request = createRequest({items: iterable});
pipe(request, destination);
world.settle();

const response = createResponse();
let delivered = 0;
const deliverAll = () => {
  const chunks = destination.chunks.slice(delivered);
  delivered = destination.chunks.length;
  if (chunks.length > 0) response.write(chunks.join(''));
};
deliverAll();
let iterator: any = null;
response.row(0).then((model: any) => {
  iterator = model.items[Symbol.asyncIterator]();
});
world.settle();

export const yields = () => {
  if (source !== 'open' || yielded === limit) return;
  yielded++;
  give({value: {item: yielded}, done: false});
};
export const ends = (outcome: 'done' | 'error') => {
  if (source !== 'open') return;
  source = outcome;
  give(outcome === 'done' ? {value: 'end', done: true} : 'error');
};
export const aborts = () => {
  if (isAborted || destination.isEnded) return;
  isAborted = true;
  abort(request, new Error('aborted'));
};

/** The tasks of the server. */
export const run = () => {
  world.runTask();
};
export const deliver = () => deliverAll();

export const ask = () => {
  if (asked === limit + 2) return;
  asked++;
  iterator.next().then(
    ({value, done}: {value: any; done: boolean}) => {
      if (done) {
        if (last === 'none') isWrong ||= value !== 'end' && value !== undefined;
        if (last === 'none') last = 'done';
        return;
      }
      got++;
      isWrong ||= last !== 'none' || value.item !== got;
    },
    () => {
      isWrong ||= last === 'done';
      last = 'error';
    },
  );
};

export const itemsAreRight = () => !isWrong;

/** @refines ./Stream.tla */
export const refinesStream = () => ({
  yielded,
  source,
  aborted: isAborted,
  asked,
  got,
  last,
});
