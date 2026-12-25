// @mutant babel-plugin-react-compiler/src/HIR/MergeOverlappingReactiveScopesHIR.js :: if (idx !== activeScopes.length - 1) { => if (false) {
// @mutant babel-plugin-react-compiler/src/HIR/MergeOverlappingReactiveScopesHIR.js :: Math.max(groupScope.range.end, scope.range.end) => groupScope.range.end
import {mergeOverlappingReactiveScopesHIR} from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/HIR/MergeOverlappingReactiveScopesHIR.js';
import {check} from '../../src/World.ts';

interface Range {
  start: number;
  end: number;
}
interface Scope {
  readonly name: string;
  readonly range: Range;
}

const LAST = 5;
const isActive = ({range}: Scope, id: number) => range.start <= id && id < range.end;
const isInside = (a: Range, b: Range) => b.start <= a.start && a.end <= b.end;
const isSameRange = (a: Range, b: Range) => isInside(a, b) && isInside(b, a);
const isDisjoint = (a: Range, b: Range) => a.end <= b.start || b.end <= a.start;

/** Two scopes become two `if` blocks, so one has to be inside the other or beside it. */
const isNested = (scopes: ReadonlyArray<Scope>) =>
  scopes.every(a =>
    scopes.every(
      b =>
        a === b ||
        isDisjoint(a.range, b.range) ||
        (!isSameRange(a.range, b.range) &&
          (isInside(a.range, b.range) || isInside(b.range, a.range))),
    ),
  );

/** `uses[id]` has the scopes of the values that instruction `id` touches. */
const mutatesTheInnermost = (
  scopes: ReadonlyArray<Scope>,
  uses: ReadonlyArray<ReadonlyArray<Scope>>,
) =>
  uses.every((own, id) =>
    own.every(
      scope =>
        !isActive(scope, id) ||
        scopes.every(
          other => other === scope || !isActive(other, id) || isInside(scope.range, other.range),
        ),
    ),
  );

type Interval = 13 | 14 | 16 | 23 | 24 | 26 | 34 | 35 | 45 | 46;

/** Instructions 1 to 5. The first one of each scope makes its value, and `mutation` changes `a` or `b`. */
export const mergedScopesAreNested = (
  a: 13 | 14 | 16,
  b: Interval,
  c: Interval,
  mutation: 0 | 2 | 4,
) => {
  const scopes = [a, b, c].map(
    (interval, index): Scope => ({
      name: 'abc'[index],
      range: {start: Math.floor(interval / 10), end: interval % 10},
    }),
  );
  const originals = scopes.map(({range}) => ({...range}));
  const uses: Array<Array<Scope>> = Array.from({length: LAST + 1}, () => []);
  for (const scope of scopes) uses[scope.range.start].push(scope);
  if (mutation !== 0) {
    const scope = scopes[mutation === 2 ? 0 : 1];
    // Later uses only read the value.
    if (!isActive(scope, mutation)) return;
    uses[mutation].push(scope);
  }
  const isRight = isNested(scopes) && mutatesTheInnermost(scopes, uses);

  // In the compiler the mutable range of a value is the range of its scope.
  const makePlace = (scope: Scope) => ({
    kind: 'Identifier',
    identifier: {scope, mutableRange: scope.range},
  });
  const places = uses.map(own => own.map(makePlace));
  const instructions = [1, 2, 3, 4, 5].map(id => ({
    id,
    lvalue: {kind: 'Identifier', identifier: {scope: null, mutableRange: {start: 0, end: 0}}},
    value: {kind: 'ArrayExpression', elements: places[id]},
  }));
  const terminal = {kind: 'goto', id: LAST + 1, block: 0};
  const fn = {
    body: {entry: 0, blocks: new Map([[0, {id: 0, kind: 'block', instructions, terminal}]])},
  };
  (mergeOverlappingReactiveScopesHIR as any)(fn);

  const merged = places.map(own => own.map(place => place.identifier.scope));
  const left = [...new Set(merged.flat())];
  check(isNested(left), 'the scopes are nested or apart');
  check(mutatesTheInnermost(left, merged), 'an instruction changes a value of its own scope only');
  check(
    uses.every((own, id) =>
      own.every((scope, index) =>
        isInside(originals[scopes.indexOf(scope)], merged[id][index].range),
      ),
    ),
    'a scope still has each instruction that changes its value',
  );
  check(!isRight || left.length === 3, 'merges only what it has to');
};
