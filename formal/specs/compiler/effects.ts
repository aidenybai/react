/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * Functions whose instructions have one aliasing effect each, for `inferMutationAliasingRanges`, and
 * a run of them on a heap by what MUTABILITY_ALIASING_MODEL.md says about each effect.
 */

/** `into` of an effect that makes a value is a new version. The others change what is there. */
export type Effect =
  | readonly ['create', number]
  | readonly ['assign' | 'maybeAlias' | 'part', number, number]
  | readonly ['capture', number, number]
  | readonly ['mutate' | 'mutateAll', number];
/** `from` has the version for each block before, by its index in `before`. */
export interface Phi {
  readonly into: number;
  readonly from: ReadonlyArray<number>;
}
export interface Block {
  readonly before: ReadonlyArray<number>;
  readonly next: ReadonlyArray<number>;
  readonly phis?: ReadonlyArray<Phi>;
  readonly effects: ReadonlyArray<Effect>;
}

export interface Built {
  readonly fn: any;
  readonly identifiers: ReadonlyMap<number, any>;
  /** The id of each instruction, by block and index. */
  readonly ids: ReadonlyArray<ReadonlyArray<number>>;
  /** The id where each block starts. Its phis stand before it. */
  readonly starts: ReadonlyArray<number>;
}

export const build = (program: ReadonlyArray<Block>): Built => {
  const identifiers = new Map<number, any>();
  let nextId = 1000;
  const makeIdentifier = (id: number) => ({
    id,
    declarationId: id,
    name: null,
    mutableRange: {start: 0, end: 0},
    scope: null,
    type: {kind: 'Poly'},
    loc: null,
  });
  const getIdentifier = (version: number) => {
    const own = identifiers.get(version) ?? makeIdentifier(version);
    identifiers.set(version, own);
    return own;
  };
  const makePlace = (identifier: any) => ({
    kind: 'Identifier',
    identifier,
    effect: '<unknown>',
    reactive: false,
    loc: null,
  });
  const get = (version: number) => makePlace(getIdentifier(version));
  const makeEffects = (effect: Effect): Array<any> => {
    const create = {kind: 'Create', into: get(effect[1]), value: 'mutable', reason: 'other'};
    if (effect[0] === 'create') return [create];
    if (effect[0] === 'mutate') return [{kind: 'Mutate', value: get(effect[1])}];
    if (effect[0] === 'mutateAll') return [{kind: 'MutateTransitive', value: get(effect[1])}];
    const own = {from: get(effect[2]!), into: get(effect[1])};
    if (effect[0] === 'capture') return [{kind: 'Capture', ...own}];
    if (effect[0] === 'part') return [{kind: 'CreateFrom', ...own}];
    if (effect[0] === 'assign') return [{kind: 'Assign', ...own}];
    return [create, {kind: 'MaybeAlias', ...own}];
  };
  let id = 1;
  const ids: Array<Array<number>> = [];
  const starts: Array<number> = [];
  const blocks = new Map<number, any>();
  for (const [index, block] of program.entries()) {
    const own: Array<number> = [];
    starts.push(id);
    const instructions = block.effects.map(effect => {
      const isNew = effect[0] !== 'capture' && effect[0] !== 'mutate' && effect[0] !== 'mutateAll';
      own.push(id);
      return {
        id: id++,
        lvalue: isNew ? get(effect[1]) : makePlace(makeIdentifier(nextId++)),
        value: {kind: 'Primitive', value: 0, loc: null},
        effects: makeEffects(effect),
        loc: null,
      };
    });
    ids.push(own);
    const {next} = block;
    const terminal: any =
      next.length === 0
        ? {kind: 'return', value: makePlace(makeIdentifier(nextId++)), effects: null}
        : next.length === 1
        ? {kind: 'goto', block: next[0]}
        : {
            kind: 'if',
            test: makePlace(makeIdentifier(nextId++)),
            consequent: next[0],
            alternate: next[1],
            fallthrough: next[1],
          };
    blocks.set(index, {
      id: index,
      kind: 'block',
      preds: new Set(block.before),
      phis: new Set(
        (block.phis ?? []).map(phi => ({
          kind: 'Phi',
          place: get(phi.into),
          operands: new Map(block.before.map((from, slot) => [from, get(phi.from[slot])])),
        })),
      ),
      instructions,
      terminal: {...terminal, id: id++, loc: null},
    });
  }
  const fn = {
    params: [],
    context: [],
    returns: makePlace(makeIdentifier(nextId++)),
    env: {enableValidations: false},
    body: {entry: 0, blocks},
  };
  return {fn, identifiers, ids, starts};
};

/** What a run has: the object of each version, and the objects in each object. */
export interface Heap {
  readonly holds: ReadonlyMap<number, number>;
  readonly parts: ReadonlyArray<ReadonlySet<number>>;
}

export const reach = (heap: Heap, object: number): ReadonlySet<number> => {
  const seen = new Set([object]);
  for (const own of seen) for (const part of heap.parts[own]) seen.add(part);
  return seen;
};

/** The heaps after an effect. More than one when the effect leaves a choice. */
export const step = (heap: Heap, effect: Effect): ReadonlyArray<Heap> => {
  const {holds, parts} = heap;
  const hold = (version: number, object: number): Heap => ({
    parts,
    holds: new Map([...holds, [version, object]]),
  });
  const fresh = (): Heap => ({
    parts: [...parts, new Set()],
    holds: new Map([...holds, [effect[1], parts.length]]),
  });
  if (effect[0] === 'create') return [fresh()];
  if (effect[0] === 'mutate' || effect[0] === 'mutateAll') return [heap];
  const from = holds.get(effect[2]!)!;
  if (effect[0] === 'assign') return [hold(effect[1], from)];
  if (effect[0] === 'maybeAlias') return [hold(effect[1], from), fresh()];
  if (effect[0] === 'capture') {
    const into = holds.get(effect[1])!;
    return [
      {holds, parts: parts.map((own, index) => (index === into ? new Set([...own, from]) : own))},
    ];
  }
  if (parts[from].size > 0) return [...parts[from]].map(part => hold(effect[1], part));
  // A part that the object had from the start.
  const own = fresh();
  return [
    {
      ...own,
      parts: own.parts.map((part, index) => (index === from ? new Set([parts.length]) : part)),
    },
  ];
};

/** The versions whose value the effect changes. */
export const getChanged = (heap: Heap, effect: Effect): ReadonlyArray<number> => {
  if (effect[0] !== 'mutate' && effect[0] !== 'mutateAll') return [];
  const object = heap.holds.get(effect[1])!;
  const changed = effect[0] === 'mutate' ? new Set([object]) : reach(heap, object);
  return [...heap.holds].filter(([, own]) => changed.has(own)).map(([version]) => version);
};

/** <<version, isBack, isDeep>> of `Aliasing.tla`. */
type Seen = readonly [number, boolean, boolean];

/**
 * The search of `Aliasing.tla` from an effect with an id, along the edges that stand before it. With
 * `isSorted` false it stops at the edges of a version where the compiler does: at the first that
 * stands after the effect, though the edge of a loop to its phi comes last whatever its place.
 */
const search = (
  program: ReadonlyArray<Block>,
  {ids, starts}: Built,
  id: number,
  effect: Effect,
  isSorted: boolean,
): ReadonlyArray<Seen> => {
  interface Edge {
    readonly kind: Effect[0];
    readonly from: number;
    readonly into: number;
    readonly id: number;
  }
  const edges: Array<Edge> = [];
  const last: Array<Edge> = [];
  const phis = new Set<number>();
  for (const [index, block] of program.entries()) {
    for (const phi of block.phis ?? []) {
      phis.add(phi.into);
      for (const [slot, from] of phi.from.entries()) {
        const isLoop = block.before[slot] >= index;
        (isLoop ? last : edges).push({kind: 'assign', from, into: phi.into, id: starts[index] - 1});
      }
    }
    for (const [slot, own] of block.effects.entries()) {
      if (own.length !== 3) continue;
      edges.push({kind: own[0], from: own[2], into: own[1], id: ids[index][slot]});
    }
  }
  const all = [...edges, ...last];
  const seen = new Map<string, Seen>();
  const queue: Array<Seen> = [[effect[1], true, effect[0] === 'mutateAll']];
  for (const [version, isBack, isDeep] of queue) {
    const key = `${version} ${isBack} ${isDeep}`;
    if (seen.has(key)) continue;
    seen.set(key, [version, isBack, isDeep]);
    for (const edge of all) {
      if (edge.from !== version) continue;
      if (edge.id < id) queue.push([edge.into, !phis.has(edge.into), isDeep]);
      else if (!isSorted) break;
    }
    for (const {kind, from, into, id: own} of all) {
      if (into !== version || own >= id) continue;
      if (kind === 'part') queue.push([from, true, true]);
      if (kind === 'capture' && isDeep) queue.push([from, true, true]);
      if ((kind === 'assign' || kind === 'maybeAlias') && isBack) queue.push([from, true, isDeep]);
    }
  }
  return [...seen.values()];
};

export interface Miss {
  readonly version: number;
  readonly effect: Effect;
  /** The search of `Aliasing.tla` comes to a version in two ways that ask for different things. */
  readonly isAmbiguous: boolean;
  /** An edge that stands after the change ran before it, in a loop. */
  readonly isLate: boolean;
  /** Only the edge of a loop to its phi leads to the version, and the search stops before it. */
  readonly isUnsorted: boolean;
}

/** Runs a function every way for some blocks, and returns the changes that no range covers. */
export const getMisses = (
  program: ReadonlyArray<Block>,
  inferRanges: (fn: any, options: {isFunctionExpression: boolean}) => unknown,
  fuel = 7,
): ReadonlyArray<Miss> => {
  const built = build(program);
  const {fn, identifiers, ids, starts} = built;
  inferRanges(fn, {isFunctionExpression: false});
  const misses: Array<Miss> = [];
  const enter = (index: number, before: number, heap: Heap, late: number, left: number): void => {
    if (left === 0) return;
    const block = program[index];
    const slot = block.before.indexOf(before);
    const holds = new Map(heap.holds);
    for (const phi of block.phis ?? []) holds.set(phi.into, heap.holds.get(phi.from[slot])!);
    const run = (at: number, own: Heap, last: number): void => {
      if (at === block.effects.length) {
        for (const next of block.next) enter(next, index, own, last, left - 1);
        return;
      }
      const effect = block.effects[at];
      const id = ids[index][at];
      const missed = getChanged(own, effect).filter(
        version => identifiers.get(version).mutableRange.end <= id,
      );
      if (missed.length > 0) {
        const keys = search(program, built, id, effect, true).map(([version]) => version);
        const found = new Set(
          search(program, built, id, effect, false).map(([version]) => version),
        );
        const isAmbiguous = new Set(keys).size < keys.length;
        for (const version of missed) {
          misses.push({
            version,
            effect,
            isAmbiguous,
            isLate: last > id,
            isUnsorted: keys.includes(version) && !found.has(version),
          });
        }
      }
      for (const next of step(own, effect)) {
        run(at + 1, next, effect.length === 3 ? Math.max(last, id) : last);
      }
    };
    const hasPhis = (block.phis ?? []).length > 0;
    run(0, {...heap, holds}, hasPhis ? Math.max(late, starts[index]) : late);
  };
  enter(0, -1, {holds: new Map(), parts: []}, 0, fuel);
  return misses;
};
