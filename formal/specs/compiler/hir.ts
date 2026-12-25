/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * Small functions in the HIR of React Compiler, and an interpreter of it.
 *
 * `lower` makes the blocks that the compiler's own `lower` makes for the same statements. It stands
 * in for it so that a check of one pass loads in seconds. `Control.tla.ts` runs the whole compiler.
 */
import {
  makeBlockId,
  makeIdentifierId,
  makeIdentifierName,
  makeInstructionId,
  makeTemporaryIdentifier,
} from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/HIR/HIR.js';
import {
  markInstructionIds,
  markPredecessors,
  reversePostorderBlocks,
} from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/HIR/HIRBuilder.js';

export type Variable = 'x' | 'y';
/** `?` is a call whose result the checks choose. */
export type Value = number | Variable | '?' | readonly ['+', Variable, number];
export type Statement =
  | readonly ['set', Variable, Value]
  | readonly ['use', Variable]
  | readonly ['return', Variable]
  | readonly ['if', Value, ReadonlyArray<Statement>, ReadonlyArray<Statement>]
  | readonly ['while', Value, ReadonlyArray<Statement>];

const loc = null;
const id = (makeInstructionId as any)(0);

export class Environment {
  outputMode = 'client';
  #identifiers = 0;
  #blocks = 0;
  get nextIdentifierId(): any {
    return (makeIdentifierId as any)(this.#identifiers++);
  }
  get nextBlockId(): any {
    return (makeBlockId as any)(this.#blocks++);
  }
}

/** A function with `let x = 0, y = 0`, the statements, and the return of `x`. */
export const lower = (statements: ReadonlyArray<Statement>): any => {
  const env = new Environment();
  const blocks = new Map<number, any>();
  const entry = env.nextBlockId;
  let current: any = {kind: 'block', id: entry, instructions: []};

  const makePlace = (identifier: any): any => ({
    kind: 'Identifier',
    identifier,
    effect: '<unknown>',
    reactive: false,
    loc,
  });
  const variables: any = {};
  for (const name of ['x', 'y']) {
    const identifier: any = (makeTemporaryIdentifier as any)(env.nextIdentifierId, loc);
    identifier.name = (makeIdentifierName as any)(name);
    variables[name] = identifier;
  }
  const push = (value: any): any => {
    const lvalue = makePlace((makeTemporaryIdentifier as any)(env.nextIdentifierId, loc));
    current.instructions.push({
      id,
      lvalue: {...lvalue},
      value: {...value, loc},
      loc,
      effects: null,
    });
    return lvalue;
  };
  const evaluate = (value: Value): any => {
    if (value === '?') {
      const callee = push({kind: 'LoadGlobal', binding: {kind: 'Global', name: 'choose'}});
      return push({kind: 'CallExpression', callee, args: []});
    }
    if (typeof value === 'number') return push({kind: 'Primitive', value});
    if (typeof value === 'string')
      return push({kind: 'LoadLocal', place: makePlace(variables[value])});
    const left = evaluate(value[1]);
    return push({kind: 'BinaryExpression', operator: '+', left, right: evaluate(value[2])});
  };
  const store = (name: Variable, kind: 'Let' | 'Reassign', value: any) =>
    push({
      kind: 'StoreLocal',
      lvalue: {place: makePlace(variables[name]), kind},
      type: null,
      value,
    });
  /** Ends the block, and goes on in the next one. */
  const end = (terminal: any, next: number, kind = 'block') => {
    const {id: blockId, ...block} = current;
    blocks.set(blockId, {
      ...block,
      id: blockId,
      terminal: {id, loc, ...terminal},
      preds: new Set(),
      phis: new Set(),
    });
    current = {kind, id: next, instructions: []};
  };
  const goto = (block: number, variant: 'Break' | 'Continue') => ({kind: 'goto', block, variant});
  /** The statements in a block of their own. */
  const enter = (own: ReadonlyArray<Statement>, terminal: any): number => {
    const outer = current;
    const block = env.nextBlockId;
    current = {kind: 'block', id: block, instructions: []};
    own.forEach(lowerStatement);
    end(terminal, block);
    current = outer;
    return block;
  };
  const lowerStatement = (statement: Statement): void => {
    if (statement[0] === 'set') {
      store(statement[1], 'Reassign', evaluate(statement[2]));
    } else if (statement[0] === 'use') {
      const callee = push({kind: 'LoadGlobal', binding: {kind: 'Global', name: 'use'}});
      push({kind: 'CallExpression', callee, args: [evaluate(statement[1])]});
    } else if (statement[0] === 'return') {
      const value = evaluate(statement[1]);
      end({kind: 'return', returnVariant: 'Explicit', value}, env.nextBlockId);
    } else if (statement[0] === 'if') {
      const fallthrough = env.nextBlockId;
      const test = evaluate(statement[1]);
      const consequent = enter(statement[2], goto(fallthrough, 'Break'));
      const alternate = enter(statement[3], goto(fallthrough, 'Break'));
      end({kind: 'if', test, consequent, alternate, fallthrough}, fallthrough);
    } else {
      const conditional = env.nextBlockId;
      const fallthrough = env.nextBlockId;
      const loop = enter(statement[2], goto(conditional, 'Continue'));
      end({kind: 'while', test: conditional, loop, fallthrough}, conditional, 'loop');
      const test = evaluate(statement[1]);
      const branch = {kind: 'branch', test, consequent: loop, alternate: fallthrough};
      end({...branch, fallthrough: conditional}, fallthrough);
    }
  };
  for (const name of ['x', 'y'] as const) store(name, 'Let', evaluate(0));
  statements.forEach(lowerStatement);
  lowerStatement(['return', 'x']);
  const fn = {
    id: 'f',
    fnType: 'Other',
    env,
    params: [],
    context: [],
    body: {entry, blocks},
    returns: makePlace((makeTemporaryIdentifier as any)(env.nextIdentifierId, loc)),
    loc,
  };
  (reversePostorderBlocks as any)(fn.body);
  (markInstructionIds as any)(fn.body);
  (markPredecessors as any)(fn.body);
  return fn;
};

/** Gives the variable to read and write for a place of the HIR. */
type GetKey = (identifier: any) => number;
/** Each version of a variable has a value of its own, and phis choose one. */
export const byVersion: GetKey = identifier => identifier.id;
/** All versions of a variable share it, as in the code that the compiler prints. */
export const byVariable: GetKey = identifier => identifier.declarationId;

/**
 * Runs a function: what it passes to `use`, then what it returns. The choices are for each call of
 * `choose`, and the run stops when it needs one more.
 */
export const interpret = (
  fn: any,
  getKey: GetKey,
  choices: ReadonlyArray<boolean>,
): Array<string> => {
  const trace: Array<string> = [];
  const values = new Map<number, any>();
  const read = (place: any) => {
    const key = getKey(place.identifier);
    if (!values.has(key)) throw new Error('reads a variable without a value');
    return values.get(key);
  };
  let rest = choices;
  let previous = -1;
  let block = fn.body.blocks.get(fn.body.entry);
  for (let fuel = 40; fuel > 0; fuel--) {
    if (getKey === byVersion) {
      const next = [...block.phis].map(phi => {
        const operand = phi.operands.get(previous);
        if (operand === undefined) throw new Error('a phi has no operand for its predecessor');
        return [getKey(phi.place.identifier), values.get(getKey(operand.identifier))] as const;
      });
      for (const [key, value] of next) values.set(key, value);
    }
    for (const {lvalue, value} of block.instructions) {
      let result: any;
      if (value.kind === 'Primitive') result = value.value;
      else if (value.kind === 'LoadGlobal') result = value.binding.name;
      else if (value.kind === 'LoadLocal') result = read(value.place);
      else if (value.kind === 'BinaryExpression') result = read(value.left) + read(value.right);
      else if (value.kind === 'StoreLocal') {
        result = read(value.value);
        values.set(getKey(value.lvalue.place.identifier), result);
      } else if (value.kind === 'CallExpression' && read(value.callee) === 'use') {
        trace.push(`use ${read(value.args[0])}`);
      } else if (value.kind === 'CallExpression') {
        if (rest.length === 0) return [...trace, 'stopped'];
        [result, ...rest] = rest;
      } else if (value.kind !== 'DeclareLocal') {
        throw new Error(`unknown instruction ${value.kind}`);
      }
      values.set(getKey(lvalue.identifier), result);
    }
    const {terminal} = block;
    if (terminal.kind === 'return') return [...trace, `return ${read(terminal.value)}`];
    previous = block.id;
    const next =
      terminal.kind === 'goto'
        ? terminal.block
        : terminal.kind === 'while'
        ? terminal.test
        : read(terminal.test)
        ? terminal.consequent
        : terminal.alternate;
    block = fn.body.blocks.get(next);
    if (block === undefined) throw new Error('goes to a block that is gone');
  }
  return [...trace, 'out of fuel'];
};
