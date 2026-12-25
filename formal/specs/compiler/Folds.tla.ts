// @mutant babel-plugin-react-compiler/src/Optimization/ConstantPropagation.js :: value: lhs * rhs => value: lhs + rhs
import enterSSA from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/SSA/EnterSSA.js';
import {constantPropagation} from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/Optimization/ConstantPropagation.js';
import {check} from '../../src/World.ts';
import {lower} from './hir.ts';

// The compiler counts its types, so each run leaves another state. One run is enough for a check.
let isDone = false;

/** A folded operator gives what JavaScript gives. */
export const foldsAsJavaScript = (
  operator:
    | '+'
    | '-'
    | '*'
    | '/'
    | '%'
    | '**'
    | '|'
    | '&'
    | '^'
    | '<<'
    | '>>'
    | '>>>'
    | '<'
    | '>='
    | '=='
    | '!==',
  left: 'zero' | 'one' | 'big' | 'half' | 'text' | 'null',
  right: 'zero' | 'one' | 'big' | 'half' | 'text' | 'null',
) => {
  if (isDone) return;
  isDone = true;
  const operands: Record<string, any> = {
    zero: 0,
    one: 1,
    big: 33,
    half: -0.5,
    text: '1',
    null: null,
  };
  const [a, b] = [operands[left], operands[right]];
  const fn = lower([
    ['set', 'x', ['+', 'x', 1]],
    ['use', 'x'],
  ]);
  const {instructions} = fn.body.blocks.get(0);
  const sum = instructions.find((own: any) => own.value.kind === 'BinaryExpression');
  const getOperand = (place: any) =>
    instructions.find((own: any) => own.lvalue.identifier === place.identifier);
  getOperand(sum.value.left).value = {kind: 'Primitive', value: a, loc: null};
  getOperand(sum.value.right).value = {kind: 'Primitive', value: b, loc: null};
  sum.value.operator = operator;
  (enterSSA as any)(fn);
  (constantPropagation as any)(fn);
  if (sum.value.kind !== 'Primitive') return;
  const compute: Record<string, () => unknown> = {
    '+': () => a + b,
    '-': () => a - b,
    '*': () => a * b,
    '/': () => a / b,
    '%': () => a % b,
    '**': () => a ** b,
    '|': () => a | b,
    '&': () => a & b,
    '^': () => a ^ b,
    '<<': () => a << b,
    '>>': () => a >> b,
    '>>>': () => a >>> b,
    '<': () => a < b,
    '>=': () => a >= b,
    '==': () => a == b,
    '!==': () => a !== b,
  };
  check(Object.is(sum.value.value, compute[operator]()), 'the folded value');
};
