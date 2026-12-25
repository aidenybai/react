// @heap 7500
// @timeout 900
// @mutant babel-plugin-react-compiler/src/Inference/InferMutationAliasingEffects.js :: operand.effect === Effect.Capture => operand.effect !== Effect.Capture
// @mutant babel-plugin-react-compiler/src/Inference/InferMutationAliasingRanges.js :: toNode.captures.set(from.identifier, index); => ;
// @mutant babel-plugin-react-compiler/src/ReactiveScopes/ExtractScopeDeclarationsFromDestructuring.js :: this.traverseScope(scope, state); => ;
// @mutant babel-plugin-react-compiler/src/ReactiveScopes/PruneNonReactiveDependencies.js :: if (!isReactive) { => if (isReactive) {
// @mutant babel-plugin-react-compiler/src/ReactiveScopes/PruneNonEscapingScopes.js :: export function pruneNonEscapingScopes(fn) { => export function pruneNonEscapingScopes(fn) { return;
// @mutant babel-plugin-react-compiler/src/HIR/MergeOverlappingReactiveScopesHIR.js :: if (scope !== groupScope) { => if (scope === groupScope) {
// @mutant babel-plugin-react-compiler/src/Optimization/OutlineFunctions.js :: value.loweredFunc.func.context.length === 0 && => value.loweredFunc.func.context.length !== 0 &&
// @mutant babel-plugin-react-compiler/src/Inference/ControlDominators.js :: frontier.add(pred); => ;
import {control, prepare} from './programs.ts';

// The first ones are those that notice a mutant, as each takes tla-ts some seconds.
const names = [
  'ClosureThatChanges',
  'LocalArray',
  'Capture',
  'Destructuring',
  'CrossingRanges',
  'IndependentValues',
  'PropertyDependency',
  'ObjectMethod',
  'NestedElements',
];
const walk = prepare(
  control,
  names,
  [0, 1].flatMap(a => [0, 1].map(b => ({a, b}))),
  {
    length: 2,
    local: ['LocalArray'],
    needs: {IndependentValues: {x: 'a', y: 'b'}, PropertyDependency: {x: 'a'}},
  },
);

export const renderTheNext = (_: 1) => walk.step();

/** The compiler takes each component. */
export const takesEachComponent = () => !walk.getProblem().startsWith('the compiler takes');

/** Compiled components with values that change and escape render the same, whatever their last props were. */
export const rendersTheSame = () => walk.getProblem() === '' || !takesEachComponent();
