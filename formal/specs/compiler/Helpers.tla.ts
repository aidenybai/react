// @mutant babel-plugin-react-compiler/src/Utils/Stack.js :: return fn(this.#value) ? true : this.#next.find(fn); => return fn(this.#value);
// @mutant babel-plugin-react-compiler/src/Utils/utils.js :: array.length = writeIndex; => ;
// @mutant babel-plugin-react-compiler/src/Utils/utils.js :: if (a.size !== b.size) { => if (a.size > b.size) {
// @mutant babel-plugin-react-compiler/src/Utils/Result.js :: return new ErrImpl(fn(this.#val)); => return this;
// @mutant babel-plugin-react-compiler/src/Utils/Keyword.js :: STRICT_MODE_RESTRICTED_WORDS.has(identifierName) => false
// @mutant babel-plugin-react-compiler/src/HIR/Types.js :: return tA.shapeId === tB.shapeId; => return true;
// @mutant babel-plugin-react-compiler/src/HIR/SourceLocation.js :: left.loc === right.loc) => true)
import {parse} from '@babel/parser';
import * as Locations from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/HIR/SourceLocation.js';
import * as Types from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/HIR/Types.js';
import * as Keyword from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/Utils/Keyword.js';
import {
  Err,
  Ok,
} from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/Utils/Result.js';
import * as Stack from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/Utils/Stack.js';
import * as utils from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/Utils/utils.js';
import {check} from '../../src/World.ts';

type Few = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
const isSame = (one: unknown, two: unknown): boolean => JSON.stringify(one) === JSON.stringify(two);
const items = [0, 1, 2];
/** The items whose bit is in a number. */
const pick = (bits: number): Array<number> => items.filter(item => (bits >> item) & 1);

/** A stack has what was pushed and not popped, and a push or a pop leaves the old stack as it was. */
export const stackIsAList = (first: 0 | 1, second: 0 | 1, third: 0 | 1, pops: 0 | 1 | 2 | 3) => {
  const pushed = [first, second, third];
  let stack: any = Stack.empty();
  for (const value of pushed) stack = stack.push(value);
  let rest = stack;
  for (let count = 0; count < pops; count++) rest = rest.pop();
  const list = (own: any): Array<number> => {
    const values: Array<number> = [];
    own.each((value: number) => values.push(value));
    return values;
  };
  const expected = pushed.slice(0, 3 - pops).reverse();
  check(isSame(list(rest), expected), 'gives the last value first');
  check(isSame(list(stack), [...pushed].reverse()), 'leaves the old stack');
  check(rest.value === (expected[0] ?? null), 'gives the value on top');
  check(rest.print(String) === expected.join(''), 'prints each value');
  for (const value of [0, 1] as const) {
    check(rest.contains(value) === expected.includes(value), 'knows its values');
    check(rest.find((own: number) => own === value) === expected.includes(value), 'finds them');
  }
};

/** A result is right or wrong, and each method runs the function for its own case only. */
export const resultHasOneCase = (isOk: boolean, isNextOk: boolean) => {
  const result: any = isOk ? Ok(1) : Err(1);
  const next: any = isNextOk ? Ok(2) : Err(2);
  const read = (own: any) => (own.isOk() ? ['ok', own.unwrap()] : ['err', own.unwrapErr()]);
  const add = (own: number) => own + 5;
  const own = isOk ? 'ok' : 'err';
  check(isSame(read(result), [own, 1]) && result.isErr() === !isOk, 'has its value');
  check(isSame(read(result.map(add)), [own, isOk ? 6 : 1]), 'map');
  check(isSame(read(result.mapErr(add)), [own, isOk ? 1 : 6]), 'mapErr');
  check(isSame(read(result.and(next)), read(isOk ? next : result)), 'and');
  check(isSame(read(result.andThen(() => next)), read(isOk ? next : result)), 'andThen');
  check(isSame(read(result.or(next)), read(isOk ? result : next)), 'or');
  check(isSame(read(result.orElse(() => next)), read(isOk ? result : next)), 'orElse');
  check(result.mapOr(9, add) === (isOk ? 6 : 9), 'mapOr');
  check(result.unwrapOr(9) === (isOk ? 1 : 9), 'unwrapOr');
  let isThrown = false;
  try {
    if (isOk) result.unwrapErr();
    else result.unwrap();
  } catch {
    isThrown = true;
  }
  check(isThrown, 'throws for the other case');
};

const words =
  'break case catch class const continue debugger default delete do else enum export extends false finally for function if import in instanceof new null return super switch this throw true try typeof var void while with let static implements interface package private protected public eval arguments async of get set as from undefined own use';

/** A word is reserved when a strict program can't have a variable with that name. */
export const knowsReservedWords = (_: 1) => {
  for (const word of words.split(' ')) {
    let isTaken = false;
    try {
      parse(`"use strict"; var ${word} = 1;`);
    } catch {
      isTaken = true;
    }
    check(Keyword.isReservedWord(word) === isTaken, `knows ${word}`);
  }
};

const primitive = {kind: 'Primitive'};
const makeFunction = (result: unknown) => ({
  kind: 'Function',
  return: result,
  shapeId: null,
  isConstructor: false,
});
const makeProperty = (name: string) => ({
  kind: 'Property',
  objectType: primitive,
  objectName: 'own',
  propertyName: {kind: 'literal', value: name},
});
/** Types that all differ. `typeEquals` says of two phis that they differ, whatever they have. */
const types: ReadonlyArray<any> = [
  primitive,
  {kind: 'Poly'},
  {kind: 'ObjectMethod'},
  {kind: 'Object', shapeId: 'one'},
  {kind: 'Object', shapeId: 'two'},
  makeFunction(primitive),
  makeFunction({kind: 'Object', shapeId: 'one'}),
  makeProperty('one'),
  makeProperty('two'),
  {kind: 'Type', id: 1000},
  {kind: 'Type', id: 1001},
];

let hasTypes = false;
/** A type is equal to itself only, and so is its copy, but that a variable gets a new one. */
export const typesAreEqualToThemselves = (_: 1) => {
  // Each call takes new numbers from the module, so more calls would never end.
  if (hasTypes) return;
  hasTypes = true;
  types.forEach((one, index) => {
    types.forEach((two, other) => {
      check(Types.typeEquals(one, two) === (index === other), `types ${index} and ${other}`);
    });
    const copy: any = Types.duplicateType(one);
    check(copy !== one && copy.kind === one.kind, 'a copy is new');
    check(Types.typeEquals(copy, one) === (one.kind !== 'Type'), 'a copy is equal');
  });
  check(!Types.typeEquals(Types.makeType(), Types.makeType()), 'each variable is new');
};

/** A place in the source keeps what Babel says, and is the same as one with the same Babel place. */
export const placesAreThoseOfBabel = (_: 1) => {
  const {GeneratedSource, getSourceLocation, getBabelLocation, areSourceLocationsEqual} =
    Locations as any;
  const loc = {start: {line: 1, column: 0}, end: {line: 1, column: 1}};
  const place = getSourceLocation({loc, start: 0, end: 1});
  const wider = getSourceLocation({loc, start: 0, end: 2});
  const other = getSourceLocation({loc: {...loc}, start: 0, end: 1});
  check(isSame(place, {loc, start: 0, end: 1}), 'keeps the offsets');
  check(getSourceLocation(null) === GeneratedSource, 'no node has no place');
  check(getSourceLocation({}, place) === place, 'a node without a place has that of another');
  check(getBabelLocation(place) === loc && getBabelLocation(loc) === loc, 'gives that of Babel');
  check(getBabelLocation(GeneratedSource) === GeneratedSource, 'gives that there is none');
  check(areSourceLocationsEqual(place, wider), 'the same place');
  check(!areSourceLocationsEqual(place, other), 'another place');
  check(!areSourceLocationsEqual(place, GeneratedSource), 'a place and none');
  check(areSourceLocationsEqual(GeneratedSource, GeneratedSource), 'none twice');
};

// Last, as it has the most cases: a failure in a law after it takes tla-ts minutes to tell.
/** The functions on sets do what their names say. */
export const setsAreSets = (first: Few, second: Few, third: Few) => {
  const [one, two, three] = [first, second, third].map(pick);
  const make = (list: ReadonlyArray<number>) => new Set(list);
  const sorted = (set: unknown) => [...(set as Set<number>)].sort();
  const union = utils.Set_union(make(one), make(two));
  check(isSame(sorted(union), pick(first | second)), 'Set_union');
  const both = utils.Set_intersect([make(one), make(two), make(three)]);
  check(isSame(sorted(both), pick(first & second & third)), 'Set_intersect');
  check(utils.Set_equal(make(one), make(two)) === (first === second), 'Set_equal');
  const isPart = (first & second) === second;
  check(utils.Set_isSuperset(make(one), make(two)) === isPart, 'Set_isSuperset');
  const has = (item: number) => two.includes(item);
  check(isSame(sorted(utils.Set_filter(make(one), has)), pick(first & second)), 'Set_filter');
  check(utils.Iterable_some(one, has) === ((first & second) !== 0), 'Iterable_some');
  const list = [...one, ...three];
  const expected = list.filter(has);
  utils.retainWhere(list, has);
  check(isSame(list, expected), 'retainWhere');
  const set = make(one);
  utils.retainWhere_Set(set, has);
  check(isSame(sorted(set), pick(first & second)), 'retainWhere_Set');
};
