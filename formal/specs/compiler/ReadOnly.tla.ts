// @mutant make-read-only-util/src/makeReadOnly.js :: if (currentPropGetter !== cachedGetter) { => if (!currentProp) {
// @mutant make-read-only-util/src/makeReadOnly.js :: savedEntries.get(key).savedVal = newVal; => ;
import buildMakeReadOnly from '../../.source/compiler/compiler/packages/make-read-only-util/src/makeReadOnly.js';
import {check} from '../../src/World.ts';

type Key = 'a' | 'b';
const keys: ReadonlyArray<Key> = ['a', 'b'];
const kinds: Record<string, string> = {
  FORGET_MUTATE_IMMUT: 'mutate',
  FORGET_DELETE_PROP_IMMUT: 'delete',
  FORGET_CHANGE_PROP_IMMUT: 'change',
  FORGET_ADD_PROP_IMMUT: 'add',
};

let told: Array<[string, string]> = [];
const makeReadOnly = (buildMakeReadOnly as any)(
  (violation: string, _source: string, key: string) => told.push([kinds[violation], key]),
  ['Skipped'],
);

const object: {a?: 1 | 2; b?: 1 | 2} = {a: 1};
let known: Array<Key> = [];
let isKnown = false;
let touched: Array<Key> = [];

export const write = (key: Key, value: 1 | 2) => {
  if (!(key in object)) return;
  told = [];
  object[key] = value;
};

export const remove = (key: Key) => {
  if (!(key in object)) return;
  told = [];
  delete object[key];
  if (!touched.includes(key)) touched = [...touched, key].sort();
};

export const add = (key: Key, value: 1 | 2) => {
  if (key in object) return;
  told = [];
  object[key] = value;
  if (!touched.includes(key)) touched = [...touched, key].sort();
};

export const makeObjectReadOnly = () => {
  told = [];
  if (makeReadOnly(object, 'source') !== object) throw new Error('returns the object');
  known = keys.filter(key => key in object);
  isKnown = true;
  touched = [];
};

const hasAccessor = (key: Key) => Object.getOwnPropertyDescriptor(object, key)?.get !== undefined;

// See repros/gaps/compiler-cfg-string.tla.ts for the numbers.
const getId = (key: string) => (key === 'a' ? 1 : 2);
const getIds = (some: ReadonlyArray<Key>) => new Set(some.map(getId));

/** @refines ./ReadOnly.tla */
export const refinesReadOnly = () => ({
  value: new Map(keys.map(key => [getId(key), object[key] ?? 0])),
  accessor: getIds(keys.filter(hasAccessor)),
  known: getIds(known),
  isKnown,
  touched: getIds(touched),
  told: new Set(told.map(([kind, key]) => [kind, getId(key)])),
});

/** A value inside is read-only from its first read on. What the util can't watch stays as it is. */
export const watchesNestedValues = (kind: 'nested' | 'frozen' | 'getter' | 'ref' | 'class') => {
  if (isKnown || touched.length > 0) return;
  told = [];
  class Skipped {
    inner = {x: 1};
  }
  const value: any =
    kind === 'nested'
      ? {inner: {x: 1}}
      : kind === 'frozen'
      ? Object.freeze({inner: {x: 1}})
      : kind === 'getter'
      ? {
          get inner() {
            return {x: 1};
          },
        }
      : kind === 'ref'
      ? {current: {x: 1}}
      : new Skipped();
  makeReadOnly(value, 'source');
  const inner = kind === 'ref' ? value.current : value.inner;
  inner.x = 2;
  check(told.length === (kind === 'nested' ? 1 : 0), 'only a watched value reports');
  check(
    kind === 'getter' || (kind === 'ref' ? value.current : value.inner).x === 2,
    'it is written',
  );
  check(makeReadOnly(null, 'source') === null && makeReadOnly(3, 'source') === 3, 'no object');
  told = [];
};
