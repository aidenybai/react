// @mutant babel-plugin-react-compiler/src/HIR/DeriveMinimalDependenciesHIR.js :: hoistableCursor = nextHoistableCursor; => void 0;
// @mutant babel-plugin-react-compiler/src/HIR/DeriveMinimalDependenciesHIR.js :: accessType = PropertyAccessType.OptionalAccess; => accessType = PropertyAccessType.UnconditionalAccess;
import {ReactiveScopeDependencyTreeHIR} from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/HIR/DeriveMinimalDependenciesHIR.js';
import {check} from '../../src/World.ts';

/** A read of `props`, such as `.a?.b`. */
type Path =
  | ''
  | '.a'
  | '?.a'
  | '.a.b'
  | '.a?.b'
  | '?.a.b'
  | '?.a?.b'
  | '.a.b.c'
  | '.a.b?.c'
  | '.a?.b.c'
  | '.d';

const parse = (path: string) =>
  [...path.matchAll(/(\??\.)([a-d])/g)].map(([, access, property]) => ({
    property,
    optional: access === '?.',
    loc: null,
  }));
type Entry = ReturnType<typeof parse>[number];

/** What JavaScript does for the read: an optional entry skips the rest when there is no object. */
const read = (value: any, path: ReadonlyArray<Entry>): unknown => {
  let current = value;
  for (const {property, optional} of path) {
    if (optional && current == null) return undefined;
    current = current[property];
  }
  return current;
};
const isSafe = (value: any, path: ReadonlyArray<Entry>) => {
  try {
    read(value, path);
    return true;
  } catch {
    return false;
  }
};

const leaves = [undefined, null, 1, 2];
const makeAll = (key: string, inner: ReadonlyArray<unknown>) => inner.map(own => ({[key]: own}));
const withC = [undefined, null, ...makeAll('c', [1, 2])];
const withB = [undefined, null, ...makeAll('b', [undefined, null, 1, withC[2], withC[3]])];
/** The props of two renders. Objects that didn't change are the same object in both. */
const values: ReadonlyArray<any> = [
  null,
  ...withB.flatMap(a => leaves.slice(2).map(d => ({a, d}))),
];

/**
 * A scope that reads `first`, and `second` too. The compiler knows that the value of `object` is an
 * object, because the component always reads a property of it. The component reads the dependencies
 * before the scope, in each render.
 */
export const dependenciesAreSafeAndComplete = (
  first: Path,
  second: Path,
  object: 'none' | '' | '.a' | '.a.b' | '.a?.b' | '?.a',
) => {
  const identifier = {id: 1, name: {kind: 'named', value: 'props'}, declarationId: 1, scope: null};
  const makeDependency = (path: ReadonlyArray<Entry>) => ({
    identifier,
    reactive: true,
    path,
    loc: null,
  });
  const reads = [parse(first), parse(second)];
  const known = object === 'none' ? [] : [parse(object)];
  const tree: any = new (ReactiveScopeDependencyTreeHIR as any)(known.map(makeDependency));
  for (const path of reads) tree.addDependency(makeDependency(path));
  const dependencies: Array<Array<Entry>> = [...tree.deriveMinimalDependencies()].map(
    ({path}: any) => path,
  );

  const possible = values.filter(value =>
    known.every(path => isSafe(value, path) && read(value, path) != null),
  );
  for (const value of possible) {
    check(
      dependencies.every(path => isSafe(value, path)),
      'a dependency never throws where the component does not',
    );
  }
  // A render that throws has no result to compare. The compiled component may miss the error.
  const rendered = possible.filter(value => reads.every(path => isSafe(value, path)));
  const getValues = (value: any, paths: ReadonlyArray<ReadonlyArray<Entry>>) =>
    paths.map(path => read(value, path));
  const isSame = (a: ReadonlyArray<unknown>, b: ReadonlyArray<unknown>) =>
    a.every((own, index) => own === b[index]);
  for (const before of rendered) {
    for (const after of rendered) {
      if (isSame(getValues(before, reads), getValues(after, reads))) continue;
      check(
        !isSame(getValues(before, dependencies), getValues(after, dependencies)),
        'a change of what the scope reads changes a dependency',
      );
    }
  }
};
