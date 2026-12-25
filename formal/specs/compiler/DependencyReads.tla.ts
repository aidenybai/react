// @mutant babel-plugin-react-compiler/src/HIR/ScopeDependencyUtils.js :: path: dep.path.slice(0, dep.path.length - 1) => path: dep.path.slice(0, 1)
// @mutant babel-plugin-react-compiler/src/HIR/ScopeDependencyUtils.js :: curr = next; => ;
// @mutant babel-plugin-react-compiler/src/HIR/ScopeDependencyUtils.js :: if (firstOptional === dep.path.length - 1) { => if (firstOptional !== dep.path.length) {
import {buildDependencyInstructions} from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/HIR/ScopeDependencyUtils.js';
import {makeTemporaryIdentifier} from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/HIR/HIR.js';
import {check} from '../../src/World.ts';
import {Environment} from './hir.ts';

type Step = '.' | '?.';
type Value = undefined | null | 0 | {readonly next: Value};

/** What JavaScript gives for `value.next?.next`, where a `?.` skips all that follows. */
const read = (value: Value, path: ReadonlyArray<Step>): unknown => {
  let own: any = value;
  for (const step of path) {
    if (step === '?.' && (own === undefined || own === null)) return undefined;
    if (own === undefined || own === null) return 'throws';
    own = own.next;
  }
  return own;
};

/**
 * Runs the blocks until the one where the instructions end. The branch of a `.` after a `?.` never
 * skips: the code generator prints it as `.`.
 */
const run = ({value, exitBlockId, place}: any, root: any, start: Value): unknown => {
  const values = new Map<number, any>([[root.id, start]]);
  const isOptional = new Map<number, boolean>();
  let block = value.blocks.get(value.entry);
  for (let fuel = 20; fuel > 0; fuel--) {
    for (const {lvalue, value: own} of block.instructions) {
      let result: any;
      if (own.kind === 'Primitive') result = own.value;
      else if (own.kind === 'LoadLocal') {
        if (!values.has(own.place.identifier.id)) throw new Error('reads a variable too early');
        result = values.get(own.place.identifier.id);
      } else if (own.kind === 'StoreLocal') {
        result = values.get(own.value.identifier.id);
        values.set(own.lvalue.place.identifier.id, result);
      } else if (own.kind === 'PropertyLoad') {
        const object = values.get(own.object.identifier.id);
        if (object === undefined || object === null) return 'throws';
        result = object[own.property];
      } else throw new Error(`unknown instruction ${own.kind}`);
      values.set(lvalue.identifier.id, result);
    }
    if (block.id === exitBlockId) return values.get(place.identifier.id);
    const {terminal} = block;
    let next: number;
    if (terminal.kind === 'goto') next = terminal.block;
    else if (terminal.kind === 'optional') {
      isOptional.set(terminal.fallthrough, terminal.optional);
      next = terminal.test;
    } else if (terminal.kind === 'branch') {
      const test = values.get(terminal.test.identifier.id);
      const isSkipped =
        isOptional.get(terminal.fallthrough) === true && (test === undefined || test === null);
      next = isSkipped ? terminal.alternate : terminal.consequent;
    } else throw new Error(`unknown terminal ${terminal.kind}`);
    block = value.blocks.get(next);
  }
  return 'never ends';
};

const starts: ReadonlyArray<Value> = [
  undefined,
  null,
  0,
  {next: undefined},
  {next: null},
  {next: {next: null}},
  {next: {next: {next: 0}}},
];

let hasRun = false;
/** The instructions for a dependency read what the dependency says, and throw when it does. */
export const readsTheDependency = (
  length: 0 | 1 | 2 | 3,
  first: Step,
  second: Step,
  third: Step,
) => {
  const path = [first, second, third].slice(0, length);
  // Each path once.
  if ([first, second, third].slice(length).includes('?.')) return;
  // Each call takes new numbers for types from the module, so more calls would never end.
  if (hasRun) return;
  hasRun = true;
  const env: any = new Environment();
  const identifier = (makeTemporaryIdentifier as any)(env.nextIdentifierId, null);
  const built = (buildDependencyInstructions as any)(
    {
      identifier,
      reactive: true,
      path: path.map(step => ({property: 'next', optional: step === '?.', loc: null})),
      loc: null,
    },
    env,
  );
  for (const start of starts) {
    check(
      run(built, identifier, start) === read(start, path),
      `reads the same as value${path.map(step => `${step}next`).join('')}`,
    );
  }
};
