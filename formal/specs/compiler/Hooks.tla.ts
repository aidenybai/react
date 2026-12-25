// @heap 7500
// @timeout 900
// @mutant babel-plugin-react-compiler/src/ReactiveScopes/FlattenReactiveLoopsHIR.js :: activeLoops.push(terminal.fallthrough); => ;
// @mutant babel-plugin-react-compiler/src/TypeInference/InferTypes.js :: export function inferTypes(func) { => export function inferTypes(func) { return;
// @mutant babel-plugin-react-compiler/src/ReactiveScopes/FlattenScopesWithHooksOrUseHIR.js :: getHookKind(fn.env, callee.identifier) != null || => false ||
// @mutant babel-plugin-react-compiler/src/ReactiveScopes/InferReactiveScopeVariables.js :: return false; => return true;
// @mutant babel-plugin-react-compiler/src/Inference/DropManualMemoization.js :: export function dropManualMemoization(func) { => export function dropManualMemoization(func) { return;
// @mutant babel-plugin-react-compiler/src/ReactiveScopes/PruneNonReactiveDependencies.js :: if (isStableType(lvalue.identifier)) { => if (!isStableType(lvalue.identifier)) {
import {hooks, prepare} from './programs.ts';

// A hook can't be in a branch, so the compiler keeps no value whose work has one in it.
const unkept = ['HookInRange', 'HookAndLoop', 'UseInBranch'];
// The first ones are those that notice a mutant, as each takes tla-ts some seconds.
const names = [
  'ManualMemo',
  'HookAndLoop',
  'Ref',
  'Reducer',
  'Hook',
  'HookInRange',
  'HookOfFunction',
  'UseInBranch',
  'Effect',
];
const walk = prepare(
  hooks,
  names,
  [0, 1].flatMap(a => [0, 1].map(b => ({a, b}))),
  {length: 2, unkept, slots: {Ref: 6, Reducer: 10}},
);

export const renderTheNext = (_: 1) => walk.step();

/** The compiler takes each component. */
export const takesEachComponent = () => !walk.getProblem().startsWith('the compiler takes');

/** Compiled components call the same hooks in the same order. */
export const rendersTheSame = () => walk.getProblem() === '' || !takesEachComponent();
