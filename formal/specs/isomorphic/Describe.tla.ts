// @mutant shared/ReactSerializationErrors.js :: return '"' + key + '"' === encodedKey ? key : encodedKey; => return key;
// @mutant shared/ReactSerializationErrors.js :: const highlight = ' '.repeat(start) + '^'.repeat(length); => const highlight = ' '.repeat(start + 1) + '^'.repeat(length);
// @mutant shared/ReactSerializationErrors.js :: if (!isObjectPrototype(getPrototypeOf(object))) { => if (false) {
// @mutant shared/ReactPerformanceTrackProperties.js :: if (prevValue !== nextValue) { => if (prevValue !== nextValue && key !== 'b') {
// @mutant shared/ReactPerformanceTrackProperties.js :: const OBJECT_WIDTH_LIMIT = 100; => const OBJECT_WIDTH_LIMIT = 1000;
import './DevHost.ts';
import {check} from '../../src/World.ts';
import * as Serialization from '../../.source/isomorphic-dev/packages/shared/ReactSerializationErrors.js';
import * as Track from '../../.source/isomorphic-dev/packages/shared/ReactPerformanceTrackProperties.js';
import {createElement} from '../../.source/isomorphic-dev/packages/react/src/jsx/ReactJSXElement.js';

type Kind =
  | 'null'
  | 'undefined'
  | 'number'
  | 'text'
  | 'long text'
  | 'function'
  | 'symbol'
  | 'list'
  | 'object'
  | 'element'
  | 'date';

const make = (kind: Kind): any =>
  ({
    null: null,
    undefined: undefined,
    number: 1,
    text: 'text',
    'long text': 'a long text that goes on and on',
    function: function name() {},
    symbol: Symbol.for('s'),
    list: [1, 2],
    object: {x: 1},
    element: createElement('i', {x: 1}),
    date: new Date(0),
  }[kind]);

/** The line under the message points at the value, whatever is before it. */
export const pointsAtTheValue = (
  kind: Kind,
  other: 'long text' | 'object',
  expanded: 'a' | 'b' | 'c' | 'none',
  isList: boolean,
) => {
  const values = ['a', 'b', 'c'].map(name => make(name === expanded ? kind : other));
  const target = isList ? values : {a: values[0], b: values[1], 'c"': values[2]};
  const index = ['a', 'b', 'c'].indexOf(expanded);
  const name = isList ? `${index}` : ['a', 'b', 'c"'][index];
  const text = Serialization.describeObjectForErrorMessage(
    target,
    expanded === 'none' ? undefined : name,
  );
  if (expanded === 'none') {
    check(!text.includes('\n') && text.length < 120, text);
    check(isList ? text.startsWith('[') : text.startsWith('{a: '), text);
    check(isList || text.includes('"c\\"": '), text);
    return;
  }
  const [empty, line, marks] = text.split('\n');
  check(empty === '' && /^ +\^+$/.test(marks), text);
  const shown = line.slice(marks.indexOf('^'), marks.length);
  const value = values[index];
  const isExpanded = typeof value === 'object' && value !== null;
  const expected = isExpanded
    ? Serialization.describeObjectForErrorMessage(value)
    : Serialization.describeValueForErrorMessage(value);
  check(shown === expected, `${shown} is not ${expected}`);
};

/** An object that Flight can copy: a plain one, with fields that are not hidden. */
export const knowsSimpleObjects = (
  prototype: 'object' | 'null' | 'class' | 'nested' | 'other realm',
  field: 'none' | 'plain' | 'getter' | 'hidden' | 'hidden key getter',
) => {
  class Point {}
  const otherRealm = Object.create(null, {toString: {value: () => '', enumerable: false}});
  const target = Object.create(
    {
      object: Object.prototype,
      null: null,
      class: Point.prototype,
      nested: {},
      'other realm': otherRealm,
    }[prototype],
  );
  if (field === 'plain') target.a = 1;
  if (field === 'getter') Object.defineProperty(target, 'a', {get: () => 1, enumerable: true});
  if (field === 'hidden') Object.defineProperty(target, 'a', {value: 1});
  if (field === 'hidden key getter') Object.defineProperty(target, 'key', {get: () => 1});
  const isPlain = prototype === 'object' || prototype === 'other realm';
  check(Serialization.isSimpleObject(target) === (isPlain && field !== 'hidden'), 'isSimpleObject');
  const name = field === 'hidden key getter' ? 'key' : 'a';
  if (prototype !== 'null') {
    check(
      Serialization.isGetter(target, name) ===
        (field === 'getter' || field === 'hidden key getter'),
      'isGetter',
    );
  }
};

type Properties = Array<[string, string]>;

/** A change in a field, at any depth that the track shows, makes a line, and equal fields none. */
export const showsChanges = (
  a: 'null' | 'number' | 'function' | 'list' | 'object' | 'element',
  c: Kind,
  d: 'number' | 'text',
  isNested: boolean,
) => {
  const b = 'number';
  const wrap = (fields: object) => (isNested ? {inner: fields} : fields);
  const before = {a: make(a), b: make(b)};
  const after = {a: a === c ? before.a : make(c), b: b === d ? before.b : make(d)};
  const properties: Properties = [];
  const isEqual = Track.addObjectDiffToProperties(wrap(before), wrap(after), properties, 0);
  const same = a === c && b === d;
  if (same) {
    check(isEqual, 'Equal objects differ');
    check(properties.length === (isNested ? 1 : 0), 'Lines for equal objects');
    check(!isNested || properties[0][1].startsWith('Referentially unequal but deeply'), 'The hint');
    return;
  }
  check(!isEqual, 'Different objects are equal');
  for (const [name, hasChanged] of [
    ['a', a !== c],
    ['b', b !== d],
  ] as const) {
    const lines = properties.filter(
      ([label]) => label.replace(/^[-+\u2007]\xa0(\xa0\xa0)*/, '') === name,
    );
    check(lines.length > 0 === hasChanged, `Lines for ${name}`);
    if (hasChanged) {
      check(
        lines.some(([label]) => label[0] === '-') && lines.some(([label]) => label[0] === '+'),
        name,
      );
    }
  }
  check(
    properties.every(([label, value]) => typeof label === 'string' && typeof value === 'string'),
    'text',
  );
};

/** A wide object shows its first 100 fields and says so. */
export const limitsWidth = (width: 99 | 100 | 101) => {
  const wide: Record<string, number> = {};
  for (let index = 0; index < width; index++) wide[`k${index}`] = index;
  const properties: Properties = [];
  Track.addObjectToProperties(wide, properties, 0, '');
  check(properties.length === Math.min(width, 100) + (width < 100 ? 0 : 1), 'The lines');
  const bytes: Properties = [];
  Track.addObjectToProperties(new Uint8Array(width), bytes, 0, '');
  check(bytes.length === 0, 'A typed array');
};
