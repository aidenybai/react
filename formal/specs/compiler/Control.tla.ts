// @heap 7500
// @timeout 900
// @mutant babel-plugin-react-compiler/src/Inference/InferReactivePlaces.js :: if (reactiveIdentifiers.isReactive(phi.place)) { => if (!reactiveIdentifiers.isReactive(phi.place)) {
// @mutant babel-plugin-react-compiler/src/ReactiveScopes/InferReactiveScopeVariables.js :: scopes.set(groupIdentifier, scope); => ;
// @mutant babel-plugin-react-compiler/src/ReactiveScopes/BuildReactiveFunction.js :: blockValue.push(continue_); => ;
// @mutant babel-plugin-react-compiler/src/ReactiveScopes/MergeReactiveScopesThatInvalidateTogether.js :: if (a.size !== b.size) { => if (a.size === b.size) {
// @mutant babel-plugin-react-compiler/src/ReactiveScopes/PropagateEarlyReturns.js :: if (scopeBlock.scope.earlyReturnValue !== null) { => if (scopeBlock.scope.earlyReturnValue === null) {
// @mutant babel-plugin-react-compiler/src/ReactiveScopes/PruneHoistedContexts.js :: if (isDeclaredByScope) { => if (!isDeclaredByScope) {
// @mutant babel-plugin-react-compiler/src/HIR/FindContextIdentifiers.js :: state.currentFn.push(path); => ;
// @mutant babel-plugin-react-compiler/src/ReactiveScopes/PruneUnusedScopes.js :: scopeBlock.scope.declarations.size === 0 || => scopeBlock.scope.declarations.size !== 0 ||
// @mutant babel-plugin-react-compiler/src/ReactiveScopes/PruneAlwaysInvalidatingScopes.js :: if (this.unmemoizedValues.has(dep.identifier)) { => if (!this.unmemoizedValues.has(dep.identifier)) {
// @mutant babel-plugin-react-compiler/src/ReactiveScopes/AlignReactiveScopesToBlockScopesHIR.js :: if (successorBlock.kind === 'block' || successorBlock.kind === 'catch') { => if (successorBlock.kind !== 'block' || successorBlock.kind === 'catch') {
import {control, prepare} from './programs.ts';

// The first ones are those that notice a mutant, as each takes tla-ts some seconds.
const names = [
  'WhileLoop',
  'ClosureThatAssigns',
  'ImmediateFunction',
  'CountingLoop',
  'EarlyReturn',
  'SwitchWithFallthrough',
  'MethodCall',
  'AssignInDestructuring',
];
const walk = prepare(
  control,
  names,
  [0, 1].flatMap(a => [0, 1].map(b => ({a, b}))),
  {length: 2},
);

export const renderTheNext = (_: 1) => walk.step();

/** The compiler takes each component. */
export const takesEachComponent = () => !walk.getProblem().startsWith('the compiler takes');

/** Compiled components with branches and loops render the same, whatever their last props were. */
export const rendersTheSame = () => walk.getProblem() === '' || !takesEachComponent();
