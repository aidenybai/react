// @mutant shared/shallowEqual.js :: if (keysA.length !== keysB.length) { => if (keysA.length > keysB.length) {
// @mutant shared/shallowEqual.js :: !hasOwnProperty.call(objB, currentKey) || => false ||
// @mutant shared/normalizeConsoleFormat.js :: if (j < args.length) { => if (j <= args.length) {
// @mutant shared/normalizeConsoleFormat.js :: switch (formatString.charCodeAt(++i)) { => switch (formatString.charCodeAt(i + 1)) {
// @mutant shared/CheckStringCoercion.js :: return '' + (value       ); => return String(value);
// @mutant shared/ReactSuspenseThrottle.js :: value >= 0 && value !== Infinity => value >= 0
// @mutant shared/ReactIODescription.js :: } else if (typeof value.url === 'string') { => } else if (value.url) {
import './ConsoleHost.ts';
import {check} from '../../src/World.ts';
import shallowEqual from '../../.source/isomorphic-dev/packages/shared/shallowEqual.js';
import objectIs from '../../.source/isomorphic-dev/packages/shared/objectIs.js';
import normalizeConsoleFormat from '../../.source/isomorphic-dev/packages/shared/normalizeConsoleFormat.js';
import formatProdErrorMessage from '../../.source/isomorphic-dev/packages/shared/formatProdErrorMessage.js';
import * as Coercion from '../../.source/isomorphic-dev/packages/shared/CheckStringCoercion.js';
import {getIODescription} from '../../.source/isomorphic-dev/packages/shared/ReactIODescription.js';
import {getValidSuspenseThrottle} from '../../.source/isomorphic-dev/packages/shared/ReactSuspenseThrottle.js';

type Field = 'absent' | 'undefined' | 'NaN' | '0' | '-0' | 'text';
type Prototype = 'object' | 'null' | 'inherits';
/** Pieces of a format string. */
type Piece = '' | 'a' | '%' | 's' | 'o' | '%c' | '%%';

const values: any = {undefined: undefined, NaN: NaN, 0: 0, '-0': -0, text: 'text'};
const object = (a: Field, b: Field, prototype: Prototype) => {
  const result =
    prototype === 'object' ? {} : Object.create(prototype === 'null' ? null : {a: 'text'});
  if (b !== 'absent') result.b = values[b];
  if (a !== 'absent') result.a = values[a];
  return result;
};

/** The same own names, with values that `Object.is` can't tell apart. */
export const comparesOwnFields = (a: Field, b: Field, c: Field, d: Field, prototype: Prototype) => {
  const left = object(a, b, 'object');
  const right = object(c, d, prototype);
  check(shallowEqual(left, right) === (a === c && b === d), 'The fields');
  check(shallowEqual(right, left) === (a === c && b === d), 'The other way around');
};

export const comparesOthers = (
  a: Exclude<Field, 'absent'> | 'null' | 'list',
  b: Exclude<Field, 'absent'> | 'null' | 'list',
) => {
  const get = (kind: string) =>
    kind === 'null' ? null : kind === 'list' ? ['text'] : values[kind];
  check((shallowEqual as any)(get(a), get(b)) === (a === b), 'shallowEqual');
  check(a === 'list' || objectIs(get(a), get(b)) === (a === b), 'objectIs');
  check(!shallowEqual({}, get(a)) && !shallowEqual(get(a), {}), 'An object and another value');
};

/** What a console prints: the arguments that a format takes go into it, and the rest after it. */
const print = (format: string, args: ReadonlyArray<string>) => {
  let next = 0;
  let text = '';
  for (let index = 0; index < format.length; index++) {
    const letter = format[index + 1];
    if (format[index] !== '%' || letter === undefined) text += format[index];
    else if (letter === '%') {
      text += '%';
      index++;
    } else if ('Ocdfios'.includes(letter) && next < args.length) {
      text += `<${args[next++]}>`;
      index++;
    } else text += '%';
  }
  return {text, taken: next};
};

/** The new format takes each argument, so text can go before and after it. */
export const normalizesFormats = (
  a: Piece,
  b: Piece,
  c: Piece,
  d: Piece,
  count: 0 | 1 | 2,
  first: 0 | 1,
) => {
  const format = a + b + c + d;
  const args = ['1', '2'].slice(0, count);
  const normalized = normalizeConsoleFormat(format, first === 1 ? [format, ...args] : args, first);
  const before = print(format, args);
  const after = print(normalized, args);
  check(after.taken === count, `${format} becomes ${normalized}`);
  const rest = args.slice(before.taken).map(arg => `<${arg}>`);
  const expected = [before.text, ...rest].filter((text, index) => index > 0 || format !== '');
  check(after.text === expected.join(' '), `${format} prints ${after.text}`);
  const longer = print(normalized + '%s', [...args, 'end']);
  check(format.endsWith('%') || longer.text === `${after.text}<end>`, `${format} can't grow`);
};

/** The page of the error reads the arguments from the address. */
export const makesAddresses = (first: 'a b' | '&args[]=x' | '#%' | '', count: 0 | 1 | 2) => {
  const args = [first, 'é'].slice(0, count);
  const message: string = (formatProdErrorMessage as any)(31, ...args);
  const [, code, address] = message.match(
    /^Minified React error #(\d+); visit (\S*) for the full /,
  )!;
  const [page, query] = address.split('?');
  check(code === '31' && page === 'https://react.dev/errors/31', address);
  const pairs = query === undefined ? [] : query.split('&').map(pair => pair.split('='));
  check(address.split('?').length <= 2 && !address.includes('#'), address);
  check(
    pairs.every(pair => pair.length === 2 && pair[0] === 'args[]'),
    address,
  );
  check(pairs.map(pair => decodeURIComponent(pair[1])).join('|') === args.join('|'), address);
};

/** As a date of `Temporal` does. */
class Instant {
  [Symbol.toPrimitive]() {
    throw new TypeError('No coercion');
  }
}

/** A value that can't be a string gives a message that names it, and the error. */
export const reportsCoercion = (
  name:
    | 'checkAttributeStringCoercion'
    | 'checkKeyStringCoercion'
    | 'checkPropStringCoercion'
    | 'checkOptionStringCoercion'
    | 'checkCSSPropertyStringCoercion'
    | 'checkHtmlStringCoercion'
    | 'checkFormFieldValueStringCoercion',
  kind: 'text' | 'null' | 'undefined' | 'object' | 'symbol' | 'throws',
) => {
  const value = {
    text: 'text',
    null: null,
    undefined: undefined,
    object: {},
    symbol: Symbol.for('s'),
    throws: new Instant(),
  }[kind];
  const messages: Array<Array<unknown>> = [];
  const {error} = console;
  console.error = (...args) => void messages.push(args);
  let thrown = false;
  try {
    (Coercion as any)[name](value, 'name');
  } catch {
    thrown = true;
  }
  console.error = error;
  const isBad = kind === 'symbol' || kind === 'throws';
  check(thrown === isBad && messages.length === (isBad ? 1 : 0), name);
  check(!isBad || messages[0].at(-1) === (kind === 'symbol' ? 'Symbol' : 'Instant'), 'The name');
};

/** A description is a string whatever the value is, and never an error. */
export const describesValues = (
  field: 'url' | 'href' | 'id' | 'name' | 'request' | 'toString',
  kind: 'text' | 'long' | 'number' | 'null' | 'object' | 'throws',
) => {
  const value = {
    text: 'value',
    long: 'x'.repeat(501),
    number: 1,
    null: null,
    object: {},
    throws: 0,
  }[kind];
  const target: any = {};
  Object.defineProperty(target, field, {
    get: () => {
      if (kind === 'throws') throw new Error('getter');
      return value;
    },
  });
  const description = getIODescription(target);
  check(typeof description === 'string', field);
  if (field !== 'request' && field !== 'toString') {
    const isShown = typeof value === 'string' || (field === 'id' && kind === 'number');
    check(description === (isShown ? String(value) : ''), `${field} gives ${description}`);
  }
};

/** "A finite number greater than or equal to 0". */
export const validatesThrottles = (
  kind: '0' | '300' | '-1' | 'Infinity' | 'NaN' | 'text' | 'null' | 'undefined',
) => {
  const input: any = {
    0: 0,
    300: 300,
    '-1': -1,
    Infinity: Infinity,
    NaN: NaN,
    text: '5',
    null: null,
    undefined: undefined,
  }[kind];
  const isValid = kind === '0' || kind === '300';
  check(getValidSuspenseThrottle(input) === (isValid ? input : null), 'The throttle');
};
