// @mutant babel-plugin-react-compiler/src/SSA/EnterSSA.js :: if (count === 0 && visitedBlocks.has(output)) { => if (false) {
// @mutant babel-plugin-react-compiler/src/SSA/EliminateRedundantPhi.js :: } while (rewrites.size > size && hasBackEdge); => } while (false);
// @mutant babel-plugin-react-compiler/src/Optimization/ConstantPropagation.js :: if (operandValue === null) { => if (operandValue === null) { continue;
import enterSSA from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/SSA/EnterSSA.js';
import {eliminateRedundantPhi} from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/SSA/EliminateRedundantPhi.js';
import {constantPropagation} from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/Optimization/ConstantPropagation.js';
import {lower, type Statement} from './hir.ts';

/**
 * Functions whose blocks each start with a read of `x`, so that the read tells which version of `x`
 * enters the block. The first block assigns 0, and `?` is a branch that this check chooses.
 */
const READ = ['use', 'x'] as const;
const functions: ReadonlyArray<ReadonlyArray<Statement>> = [
  [['if', '?', [READ, ['set', 'x', 1]], [READ]], READ],
  [['if', '?', [READ, ['set', 'x', 1]], [READ, ['set', 'x', 2]]], READ, ['set', 'x', 3]],
  [['if', '?', [READ], [READ]], READ],
  [['while', 'x', [READ, ['set', 'x', 1]]], READ],
  // The phi of the outer loop is redundant only once the one of the inner loop is gone.
  [['while', 'x', [READ, ['while', 'x', [READ]], READ]], READ],
  [
    ['set', 'x', 2],
    ['while', 'x', [READ, ['if', '?', [READ, ['set', 'x', 1]], [READ]], READ]],
    READ,
  ],
  [['while', 'x', [READ, ['while', 'x', [READ]], READ, ['set', 'x', 2]]], READ],
];
const MAX_BLOCK = 7;
const blockIds = Array.from({length: MAX_BLOCK + 1}, (_, id) => id);
const NONE = -1;

type Version = readonly ['set' | 'phi', number];
interface Program {
  readonly next: ReadonlyArray<ReadonlyArray<number>>;
  readonly sets: ReadonlyArray<number>;
  readonly phis: ReadonlyArray<number>;
  readonly enter: ReadonlyArray<Version>;
  /** The versions whose reads constant propagation replaces, with the constant. */
  readonly known: Record<string, number>;
}

const getName = (version: Version) => version.join(' ');
const isX = (place: any) => place.identifier.name?.value === 'x';

/** The names of the versions that the passes gave to `x`. */
const describe = (fn: any): Program => {
  const versions = new Map<any, Version>();
  const next: Array<ReadonlyArray<number>> = blockIds.map(() => []);
  const sets = blockIds.map(() => NONE);
  const phis: Array<number> = [];
  for (const [id, block] of fn.body.blocks) {
    if (id > MAX_BLOCK) throw new Error('the function has too many blocks');
    for (const phi of block.phis) {
      if (!isX(phi.place)) continue;
      phis.push(id);
      versions.set(phi.place.identifier, ['phi', id]);
    }
    const constants = new Map<any, number>();
    for (const {lvalue, value} of block.instructions) {
      if (value.kind === 'Primitive') constants.set(lvalue.identifier, value.value);
      if (value.kind !== 'StoreLocal' || !isX(value.lvalue.place)) continue;
      // The second assignment of a block takes the place of the first, which nobody reads.
      sets[id] = constants.get(value.value.identifier)!;
      versions.set(value.lvalue.place.identifier, ['set', id]);
    }
    const {terminal} = block;
    if (terminal.kind === 'goto') next[id] = [terminal.block];
    else if (terminal.kind === 'while') next[id] = [terminal.test];
    else if (terminal.kind !== 'return') next[id] = [terminal.consequent, terminal.alternate];
  }
  const reads: Array<[Version, any]> = [];
  const enter = blockIds.map((id): Version => {
    const load = fn.body.blocks
      .get(id)
      ?.instructions.find((instruction: any) => instruction.value.kind === 'LoadLocal');
    if (id === 0 || load === undefined) return ['set', 0];
    const version = versions.get(load.value.place.identifier);
    if (version === undefined) throw new Error('a block reads a version that nobody makes');
    reads.push([version, load]);
    return version;
  });
  (constantPropagation as any)(fn);
  const known: Record<string, number> = {};
  for (const [version, {value}] of reads) {
    if (value.kind === 'Primitive') known[getName(version)] = value.value;
  }
  return {next, sets, phis: phis.sort(), enter, known};
};

const compiled = functions.map(statements => {
  const fn = lower(statements);
  (enterSSA as any)(fn);
  (eliminateRedundantPhi as any)(fn);
  return describe(fn);
});

const empty: Program = {
  next: blockIds.map(() => []),
  sets: blockIds.map(id => (id === 0 ? 0 : NONE)),
  phis: [],
  enter: blockIds.map((): Version => ['set', 0]),
  known: {},
};
let program: Program | undefined;
let at = 0;
let value = 0;
let held: Record<string, number> = {};
const getLeave = (own: Program, id: number): Version =>
  own.sets[id] === NONE ? own.enter[id] : ['set', id];

export const start = (index: 0 | 1 | 2 | 3 | 4 | 5 | 6) => {
  if (program !== undefined) return;
  program = compiled[index];
  value = program.sets[0];
  held = {[getName(['set', 0])]: value};
};

export const run = (index: 0 | 1) => {
  const to = program?.next[at][index];
  if (program === undefined || to === undefined) return;
  const next = {...held};
  if (program.phis.includes(to)) {
    next[getName(['phi', to])] = held[getName(getLeave(program, at))];
  }
  if (program.sets[to] !== NONE) {
    value = program.sets[to];
    next[getName(['set', to])] = value;
  }
  held = next;
  at = to;
};

export const readsTheVariable = () => {
  const own = program ?? empty;
  return program === undefined || held[getName(getLeave(own, at))] === value;
};

export const constantsAreRight = () =>
  Object.entries(program?.known ?? {}).every(
    ([name, known]) => held[name] === undefined || held[name] === known,
  );

/** A block has a phi only when blocks before it leave different versions. */
export const phisAreMinimal = () =>
  program === undefined ||
  program.phis.every(id => {
    const own = program!;
    const before = blockIds.filter(from => own.next[from].includes(id));
    const versions = before.map(from => getName(getLeave(own, from)));
    return new Set(versions.filter(name => name !== getName(['phi', id]))).size > 1;
  });

/** @refines ./SSAOfEightBlocks.tla */
export const refinesSSA = () => {
  const own = program ?? empty;
  const versions = blockIds.flatMap(
    (id): Array<Version> => [
      ['set', id],
      ['phi', id],
    ],
  );
  return {
    isCompiled: program !== undefined,
    next: new Map(blockIds.map(id => [id, new Set(own.next[id])])),
    sets: new Map(blockIds.map(id => [id, own.sets[id]])),
    phis: new Set(own.phis),
    enter: new Map(blockIds.map(id => [id, own.enter[id]])),
    known: new Map(versions.map(version => [version, own.known[getName(version)] ?? NONE])),
    at,
    value,
    held: new Map(
      versions.map(version => [
        version,
        program === undefined
          ? getName(version) === 'set 0'
            ? 0
            : NONE
          : held[getName(version)] ?? NONE,
      ]),
    ),
  };
};
