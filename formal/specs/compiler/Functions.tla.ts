// @heap 7500
// @timeout 900
// @mutant babel-plugin-react-compiler/src/Inference/AnalyseFunctions.js :: fn.aliasingEffects = functionEffects; => ;
// @mutant babel-plugin-react-compiler/src/Optimization/ConstantPropagation.js :: constants.set(phi.place.identifier.id, value); => ;
// @mutant babel-plugin-react-compiler/src/HIR/PruneUnusedLabelsHIR.js :: label.instructions.push(...next.instructions, ...fallthrough.instructions); => ;
// @mutant babel-plugin-react-compiler/src/ReactiveScopes/PruneAlwaysInvalidatingScopes.js :: visitReactiveFunction(fn, new Transform(), false); => ;
// @mutant babel-plugin-react-compiler/src/Inference/AnalyseFunctions.js :: capturedOrMutated.add(effect.from.identifier.id); => ;
// @mutant babel-plugin-react-compiler/src/Inference/InlineImmediatelyInvokedFunctionExpressions.js :: return exitCount === 1 && hasReturn; => return exitCount !== 1 && hasReturn;
// @mutant babel-plugin-react-compiler/src/SSA/EliminateRedundantPhi.js :: eliminateRedundantPhi(instr.value.loweredFunc.func, rewrites); => ;
// @mutant babel-plugin-react-compiler/src/ReactiveScopes/CollectReferencedGlobals.js :: state.add(value.binding.name); => ;
import {functions, prepare} from './programs.ts';

const names = [
  'KnownFunctionOfArgument',
  'GlobalLikeTemporary',
  'PhiOfSame',
  'LabelOnly',
  'HookAfterChange',
  'FunctionInBranch',
  'IifeWithLoop',
  'TryInFunction',
  'ConstantBranch',
];
const walk = prepare(
  functions,
  names,
  [0, 1].flatMap(a => [0, 1].map(b => ({a, b}))),
  {
    length: 2,
    unkept: ['HookAfterChange'],
    needs: {KnownFunctionOfArgument: {x: 'a'}},
    slots: {PhiOfSame: 5, LabelOnly: 3, HookAfterChange: 2, ConstantBranch: 2},
  },
);

export const renderTheNext = (_: 1) => walk.step();

/** The compiler takes each component. */
export const takesEachComponent = () => !walk.getProblem().startsWith('the compiler takes');

/** Compiled components render the same, and compare nothing that can't change. */
export const rendersTheSame = () => walk.getProblem() === '' || !takesEachComponent();
