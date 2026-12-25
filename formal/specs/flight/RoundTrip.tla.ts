// @mutant react-server/src/ReactFlightServer.js :: return '$' + value; => return value;
import {isSame, send} from '../../src/flight.ts';

/**
 * The client reads what the server was given: the same types and contents, and
 * the same objects shared, wherever the network cuts the bytes in two.
 */
const shared = {x: 1};
const cyclic: any = {n: 1};
cyclic.self = cyclic;
const loop: any = {};
loop.a = {back: loop};

const models = {
  dollar: ['$', '$$', '$1', '$undefined', '$@0', 'a:b', '"\\\n'],
  unicode: ['é€😀', '\u2028'],
  numbers: [0, -0, NaN, Infinity, -Infinity, 1.5],
  bigint: [0n, -5n, 12345678901234567890n],
  empty: [undefined, null, true, false, [], {}],
  date: [new Date(0), new Date(-1)],
  map: new Map<unknown, unknown>([
    ['a', 1],
    [{k: 1}, new Map()],
  ]),
  set: new Set<unknown>([1, '1', new Set([2])]),
  shared: [shared, shared, {shared}],
  cyclic,
  loop,
  symbol: [Symbol.for('a'), Symbol.for('$x')],
  bytes: {a: new Uint8Array([10, 0, 255]), b: 'x'},
  shorts: [new Int16Array([1, 2]), 1],
  buffer: {b: new Uint8Array([1, 2]).buffer},
};
type Name = keyof typeof models;

/** tla-ts starts at every value of a variable without one. */
let name!: Name;
let result: 'none' | 'same' | 'different' | 'lost' | 'error' = 'none';
/** No model here has more bytes than this. */
const limit = 80;
let cut = 0;

/** Tries the next place to cut. Past the end the bytes come whole. */
export const next = () => {
  if (cut === limit) return;
  const model = models[name];
  const {value, error, isSettled} = send(model, [cut]);
  cut++;
  result = !isSettled
    ? 'lost'
    : error !== undefined
    ? 'error'
    : isSame(model, value)
    ? 'same'
    : 'different';
};

export const arrivesUnchanged = () => result === 'none' || result === 'same';
