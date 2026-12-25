// @mutant react-client/src/ReactFlightReplyClient.js :: return '$' + value; => return value;
// @mutant react-server/src/ReactFlightReplyServer.js :: if (value === '$-0') { => if (false) {
import {bundler} from '../../src/flight-client.ts';
import {Client, decode, encode, type Result} from '../../src/flight-reply.ts';
import {isSame} from '../../src/flight.ts';

/** The server function gets the arguments that the client gave: types, contents and shared objects. */
const shared = {x: 1};
const cyclic: any = {n: 1};
cyclic.self = cyclic;
const form = new FormData();
form.append('name', 'Ada');
form.append('$1', '$2');

const reference = (Client.registerServerReference as any)(() => 'on the client', 'module#sum');
bundler.modules.module = {sum: (...values: Array<number>) => values.join('+')};
const manifest = {'module#sum': {id: 'module', chunks: [], name: 'sum'}};

const values = {
  dollar: ['$', '$$', '$1', '$undefined', '$@0', 'a:b', '"\\\n'],
  numbers: [0, -0, NaN, Infinity, -Infinity, 1.5],
  bigint: [0n, -5n, 12345678901234567890n],
  text: '$',
  empty: [null, true, false, [], {}],
  date: [new Date(0), new Date(-1)],
  map: [
    new Map<unknown, unknown>([
      ['a', 1],
      [{k: 1}, new Map()],
    ]),
  ],
  set: [new Set<unknown>([1, '1', new Set([2])])],
  shared: [shared, shared, {shared}],
  cyclic,
  bytes: [new Uint8Array([10, 0, 255]), new Int16Array([-1, 2])],
  buffer: {b: new Uint8Array([1, 2]).buffer},
  form: [form, 1],
  action: [reference, reference.bind(null, 1, 2)],
  promise: [Promise.resolve('$later')],
};
type Name = keyof typeof values;

/** tla-ts starts at every value of a variable without one. */
let name!: Name;
let body: Result | null = null;
let result: Result | null = null;
/** What the promise in the arguments gave. */
let later = 'waiting';

export const encodes = () => {
  if (body === null) body = encode(values[name]);
};
export const decodes = () => {
  if (body?.state !== 'value' || result !== null) return;
  result = decode(body.value, {manifest});
  if (name === 'promise')
    result.value[0].then(
      (value: string) => (later = value),
      () => (later = 'error'),
    );
};

const isRight = (value: any): boolean => {
  if (name === 'form') return [...value[0].entries()].join() === 'name,Ada,$1,$2' && value[1] === 1;
  if (name === 'action') return value[0](7) === '7' && value[1](7) === '1+2+7';
  if (name === 'promise') return later === '$later';
  return isSame(values[name], value);
};
export const encodeSucceeds = () => body === null || body.state === 'value';
export const arrivesUnchanged = () =>
  result === null || (result.state === 'value' && isRight(result.value));
