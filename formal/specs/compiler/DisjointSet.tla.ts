// @mutant babel-plugin-react-compiler/src/Utils/DisjointSet.js :: while (itemParent !== root) { => if (itemParent !== root) {
// @mutant babel-plugin-react-compiler/src/Utils/DisjointSet.js :: root = first; => root = items[0] ?? first;
import DisjointSet from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/Utils/DisjointSet.js';
import {check} from '../../src/World.ts';

const items = [1, 2, 3, 4] as const;
type Item = (typeof items)[number];

/** `find` shortens paths, so a property that called it would change the state: replay the calls instead. */
let unions: Array<ReadonlyArray<Item>> = [];

export const union = (first: Item, rest: [] | [1 | 2 | 4] | [3, 4]) => {
  if (unions.length < 2) unions.push([first, ...rest]);
};

const build = (calls: ReadonlyArray<ReadonlyArray<Item>>): any => {
  const sets: any = new (DisjointSet as any)();
  for (const call of calls) sets.union([...call]);
  return sets;
};

const isPartition = (sets: any): boolean => {
  const known = items.filter(item => sets.has(item));
  const built: Array<Set<Item>> = sets.buildSets();
  const all = built.flatMap(set => [...set]);
  const canonical: Map<Item, Item> = sets.canonicalize();
  return (
    all.length === known.length &&
    new Set(all).size === all.length &&
    sets.size === all.length &&
    canonical.size === all.length &&
    built.every(set => {
      const leader = sets.find([...set][0]);
      return [...set].every(item => sets.find(item) === leader && canonical.get(item) === leader);
    }) &&
    items.every(item => sets.has(item) || sets.find(item) === null)
  );
};

export const buildsAPartition = () => isPartition(build(unions));

/** Four unions of pairs, with each set read or not before the last: it makes the longest paths. */
export const unionsOfPairsAreTransitive = (
  one: 12 | 21,
  two: 34 | 43,
  three: 13 | 24 | 32 | 12,
  four: 14 | 23 | 31 | 34,
  isRead: boolean,
) => {
  if (unions.length > 0) return;
  const pairs = [one, two, three, four].map(
    pair => [Math.floor(pair / 10), pair % 10] as Array<Item>,
  );
  const sets = build(pairs.slice(0, 3));
  if (isRead) sets.canonicalize();
  sets.union([...pairs[3]]);
  const together = new Map<Item, Set<Item>>();
  for (const pair of pairs) {
    const merged = new Set(pair.flatMap(item => [item, ...(together.get(item) ?? [])]));
    for (const item of merged) together.set(item, merged);
  }
  check(isPartition(sets), 'the sets are a partition');
  check(
    items.every(i =>
      items.every(
        j =>
          (sets.has(i) && sets.has(j) && sets.find(i) === sets.find(j)) ===
          (together.get(i)?.has(j) ?? false),
      ),
    ),
    'two items share a set only when a chain of unions joins them',
  );
};

/** @refines ./DisjointSet.tla */
export const refinesDisjointSet = () => {
  const sets = build(unions);
  const known = items.filter(item => sets.has(item));
  return {
    known: new Set(known),
    leader: new Map(known.map(item => [item, sets.find(item)])),
  };
};
