// @mutant shared/hasOwnProperty.js :: const hasOwnProperty = Object.prototype.hasOwnProperty; => const hasOwnProperty = () => true;
import {decode, type Result} from '../../src/flight-reply.ts';

/**
 * A reply whose fields aren't what a client would send. The root always gets a
 * value or an error, once. A value has only what was sent: no function, no
 * property from a prototype, and no object of another kind.
 *
 * Entries of streams aren't part of the input here, nor dates: what `Date.parse` makes
 * of text like '2' is up to the engine, and tla-ts leaves it out.
 */
const tags = [...'$@hTQWKiI-NunAoSgBX', ''];
const references = ['', '1', '2', '0', '1:a', '1:__proto__', '1:constructor', 'z'];
const parts = ['none', '[1]', '{"a":[2]}', '"$2"', '"$0"', '{"a":"$1"', 'file'];
const places = [
  (text: string) => text,
  (text: string) => `[${text}]`,
  (text: string) => `{"then":${text}}`,
  (text: string) => `{"__proto__":${text}}`,
];
const count = tags.length * references.length * parts.length;

/** The next of all combinations. One after the other, since each keeps its objects in the state. */
let index = 0;
let results: Array<Result> = [];

const send = (text: string, part: string): Result => {
  const form = new FormData();
  form.append('0', text);
  if (part === 'file') form.append('1', new Blob([new Uint8Array([1, 2, 3, 4])]) as any);
  else if (part !== 'none') form.append('1', part);
  return decode(form);
};

export const sendNext = () => {
  if (index === count) return;
  const part = parts[index % parts.length];
  const rest = Math.floor(index / parts.length);
  const reference = references[rest % references.length];
  const tag = tags[Math.floor(rest / references.length)];
  results = places.map(place => send(place(JSON.stringify(`$${tag}${reference}`)), part));
  index++;
};

const plain: ReadonlyArray<unknown> = [
  Object.prototype,
  Array.prototype,
  Map.prototype,
  Set.prototype,
];
const hasOnlyData = (value: any, seen: Array<unknown> = []): boolean => {
  if (typeof value === 'function') return false;
  if (typeof value !== 'object' || value === null || seen.includes(value)) return true;
  const next = [...seen, value];
  if (value instanceof Map || value instanceof Set)
    return [...value].every(item => hasOnlyData(item, next));
  // Dates, files, streams and promises have no properties of the sender.
  if (!plain.includes(Object.getPrototypeOf(value))) return true;
  return Object.keys(value).every(key => hasOnlyData(value[key], next));
};

export const settlesOnce = () => results.every(({state}) => state === 'value' || state === 'error');
export const hasOnlyWhatWasSent = () =>
  results.every(({state, value}) => state !== 'value' || hasOnlyData(value));
export const prototypesStay = () => !('a' in {}) && Object.keys(Object.prototype).length === 0;
