// @mutant react-server-dom-webpack/src/server/ReactFlightDOMServerNode.js :: tail.queuedFields.push(name, value); => resolveField(response, name, value);
// @mutant react-server-dom-webpack/src/server/ReactFlightDOMServerNode.js :: closed = true; => closed = true; return;
import {bundler} from '../../src/flight-client.ts';
import {Reader, isSame} from '../../src/flight.ts';
import {Busboy} from '../../src/flight-busboy.ts';
import {Client, encode, world} from '../../src/flight-reply.ts';
import * as Node from '../../.source/flight-server/packages/react-server-dom-webpack/src/server/ReactFlightDOMServerNode.js';

/**
 * The arguments of a server function that come through `decodeReplyFromBusboy`,
 * while the body is still being sent. The files are read at any speed. The parts
 * come in any order that keeps the items of a stream in theirs, and that has
 * files, forms, Maps, Sets and actions before the parts that refer to them. The
 * server gets the arguments that the client gave. When the body stops early or
 * the connection fails, what is missing is an error, and nothing waits.
 */
const items = (...values: Array<unknown>) => ({
  [Symbol.asyncIterator]: () => {
    const rest = [...values];
    return {
      next: () =>
        Promise.resolve(
          rest.length > 0 ? {done: false, value: rest.shift()} : {done: true, value: {last: 1}},
        ),
    };
  },
});
const stream = (type: any, ...values: Array<unknown>) =>
  new ReadableStream({
    type,
    start(controller: any) {
      values.forEach(value => controller.enqueue(value));
      controller.close();
    },
  });
const form = new FormData();
form.append('file', new File(['ab'], 'a.txt', {type: 'text/plain'}));
form.append('field', 'x');
const reference = (Client.registerServerReference as any)(() => {}, 'module#sum');
bundler.modules.module = {sum: (...values: Array<unknown>) => values.join('+')};
const manifest = {'module#sum': {id: 'module', chunks: [], name: 'sum'}};
const shared = {x: 1};

const values = {
  map: () => [new Map([['key', shared]]), new Set([shared]), shared],
  promise: () => [Promise.resolve(shared), shared],
  iterable: () => [items({a: 1}, new Uint8Array([1, 2]), 'b')],
  stream: () => [stream(undefined, {a: 1}, new Map([['k', 1]]), 'b')],
  bytes: () => [stream('bytes', new Uint8Array([1, 2]), new Uint8Array([3]))],
  action: () => [reference.bind(null, 1, 2)],
  form: () => [form, new Uint8Array([7])],
};
const expected: Record<keyof typeof values, unknown> = {
  map: values.map(),
  promise: [{state: 'value', items: [], value: shared}, shared],
  iterable: [{state: 'value', items: [{a: 1}, new Uint8Array([1, 2]), 'b'], value: {last: 1}}],
  stream: [{state: 'value', items: [{a: 1}, new Map([['k', 1]]), 'b'], value: undefined}],
  // The client joins the bytes of a stream.
  bytes: [{state: 'value', items: [new Uint8Array([1, 2, 3])], value: undefined}],
  action: ['1+2+7'],
  form: ['a.txt,97,98,x', new Uint8Array([7])],
};

let name!: keyof typeof values;
const body = encode(values[name]());
const busboy = new Busboy();
const reader = new Reader();
const seen = reader.read((Node.decodeReplyFromBusboy as any)(busboy, manifest));
let sent: Array<number> = [];
let ending: 'no' | 'complete' | 'early' | 'error' = 'no';

type Entry = [name: string, value: any];
const entries = (): Array<Entry> => (body.state === 'value' ? [...body.value.entries()] : []);
/** Values that the server builds at once from another part. React refuses such a part when it comes later. */
const tags = ['Q', 'W', 'h', 'K', 'B', 'o'];
const refersTo = ([, value]: Entry, [name]: Entry) => {
  const id = name.startsWith('_') ? name.split('_')[1] : name;
  return typeof value === 'string' && tags.some(tag => value.includes(`"$${tag}${id}"`));
};
export const sends = (index: number & (0 | 1 | 2 | 3 | 4 | 5)) => {
  const entry = entries()[index];
  if (ending !== 'no' || entry === undefined || sent.includes(index)) return;
  const isTooEarly = entries().some(
    (other, i) =>
      !sent.includes(i) && ((i < index && other[0] === entry[0]) || refersTo(entry, other)),
  );
  if (isTooEarly) return;
  sent = [...sent, index];
  if (typeof entry[1] === 'string') busboy.field(...entry);
  else busboy.file(...entry);
};
/** @fair */
export const run = () => {
  world.runMicrotasks();
  busboy.readFile();
};
export const ends = () => {
  if (ending !== 'no' || body.state !== 'value' || busboy.files.length > 0) return;
  ending = sent.length === entries().length ? 'complete' : 'early';
  busboy.emit('finish');
};
export const fails = () => {
  if (ending !== 'no') return;
  ending = 'error';
  busboy.destroy(new Error('aborted'));
};

/** Actions and forms are compared by what they do. */
const describe = (value: any): unknown => {
  if (name === 'action') return [value[0](7)];
  if (name === 'form') {
    const [file, field] = [value[0].get('file'), value[0].get('field')];
    return [[file.name, ...file._bytes, field].join(), value[1]];
  }
  return value;
};
export const encodeSucceeds = () => body.state !== 'error';
export const arrivesUnchanged = () =>
  ending !== 'complete' ||
  reader.waiting > 0 ||
  (seen.state === 'value' && isSame(describe(seen.value), expected[name]));
const isSettled = () => reader.waiting === 0;
/** @leadsTo isSettled */
export const isOver = () => ending !== 'no';
