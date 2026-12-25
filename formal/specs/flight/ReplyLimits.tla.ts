// @mutant react-server/src/ReactFlightReplyServer.js :: if (newCount > response._arraySizeLimit && arrayContext.fork) { => if (false) {
// @mutant react-server/src/ReactFlightReplyServer.js :: if (boundArgs.length > MAX_BOUND_ARGS) { => if (boundArgs.length > MAX_BOUND_ARGS + 1) {
import {bundler} from '../../src/flight-client.ts';
import {decode, type Result} from '../../src/flight-reply.ts';

/**
 * A small reply can name one array many times, so its arrays can be huge when
 * something writes them out, as `String` does. A reply that is accepted has no
 * array that is longer than `arraySizeLimit` in that form. Two kinds of arrays
 * can be: those in which no array has two items, because they don't multiply,
 * and those that contain themselves, because `String` leaves out the repetition.
 *
 * The limit can also refuse a reply that would be a bit below it: a row counts
 * all of a part that it takes something from.
 */
const limit = 9;
const rows = [
  ['"$1"', '"$2"', '"$1:0"', '["$1"]', '["$2","$2"]', '{"a":"$1"}', '"text"'],
  ['"$2"', '"$2:0"', '"$0"', '["$2","$2"]', '"$n1234"'],
  ['1', '[1,1]', '"$1:0"', '"long text"'],
];
/** All rows with one item or two. */
const bodies = rows.map(items => [
  ...items.map(item => `[${item}]`),
  ...items.flatMap(first => items.map(second => `[${first},${second}]`)),
]);
const [first, second, third] = bodies;
const count = first.length * second.length * third.length;

/** The length of an array when it is written out, or undefined if it contains itself. */
const write = (value: any, parents: Array<unknown> = []): number | undefined => {
  if (typeof value === 'string') return value.length;
  if (typeof value === 'bigint') return String(value).length;
  if (!Array.isArray(value)) return 0;
  if (parents.includes(value)) return undefined;
  let length = value.length + 1;
  for (const item of value) {
    const inner = write(item, [...parents, value]);
    if (inner === undefined) return undefined;
    length += inner;
  }
  return length;
};
const hasFork = (value: any): boolean =>
  Array.isArray(value) && (value.length > 1 || value.some(hasFork));

/** Every 23rd body, since they are checked one after the other. */
const step = 23;
let index = 0;
let result: Result | null = null;
/** @fair */
export const next = () => {
  if (index >= count) return;
  const form = new FormData();
  form.append('0', first[index % first.length]);
  form.append('1', second[Math.floor(index / first.length) % second.length]);
  form.append('2', third[Math.floor(index / first.length / second.length)]);
  result = decode(form, {arraySizeLimit: limit});
  index += step;
};
export const staysInTheLimit = () => {
  if (result?.state !== 'value') return true;
  const length = write(result.value);
  return length === undefined || length <= limit || !hasFork(result.value);
};
export const isAnswered = () =>
  result === null || result.state === 'value' || result.state === 'error';
/** @eventually */
export const checksAll = () => index >= count;

/** The other limits are fixed: 300 digits, and 1000 bound arguments. */
bundler.modules.module = {count: (...values: Array<unknown>) => values.length};
const manifest = {module: {id: 'module', chunks: [], name: 'count'}};
const decodeAction = (length: number) => {
  const form = new FormData();
  form.append('0', '["$h1"]');
  form.append('1', '{"id":"module","bound":"$@2"}');
  form.append('2', `[${Array.from({length}, () => 0).join()}]`);
  return decode(form, {manifest});
};
const digits = [300, 301].map(length => decode(`"$n${'1'.repeat(length)}"`).state);
const actions = [1000, 1001].map(decodeAction);
let isCalled = false;
let calls: Array<unknown> = [];
/** The bound arguments are a promise, so the action is there one step later. */
export const call = () => {
  if (isCalled) return;
  isCalled = true;
  calls = actions.map(({state, value}) => (state === 'value' ? value[0]() : state));
};
export const refusesLargeValues = () =>
  digits.join() === 'value,error' && (!isCalled || calls.join() === '1000,error');
