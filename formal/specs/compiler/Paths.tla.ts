// @heap 7500
// @timeout 900
// @mutant babel-plugin-react-compiler/src/ReactiveScopes/CodegenReactiveFunction.js :: if (block.body.length !== 0) { => if (block.body.length === 0) {
// @mutant babel-plugin-react-compiler/src/HIR/PropagateScopeDependenciesHIR.js :: scope.dependencies.add(candidateDep); => ;
// @mutant babel-plugin-react-compiler/src/HIR/CollectHoistablePropertyLoads.js :: entry.optional && nodes.has(currNode) ? => entry.optional ?
// @mutant babel-plugin-react-compiler/src/HIR/CollectHoistablePropertyLoads.js :: const neighborAccesses = Set_intersect( => const neighborAccesses = ((sets) => new Set(sets.flatMap((own) => [...own])))(
// @mutant babel-plugin-react-compiler/src/Optimization/PruneMaybeThrows.js :: return true; => return false;
// @mutant babel-plugin-react-compiler/src/HIR/CollectOptionalChainDependencies.js :: optional: optional.terminal.optional, => optional: false,
import {paths, prepare} from './programs.ts';

// The first ones are those that notice a mutant, as each takes tla-ts some seconds.
const names = [
  'OptionalCall',
  'OptionalFirstInScope',
  'ReadInTry',
  'ReadInBothBranches',
  'ReadInCalledFunction',
  'ReadOfProps',
  'OptionalAndRead',
  'ReadAfterBreak',
  'ReadInLoop',
  'Parts',
  'PartInCalledFunction',
];
const walk = prepare(
  paths,
  names,
  [null, {n: null}, {n: {m: [1]}}].flatMap(a => [0, 1].map(b => ({a, b}))),
  {
    length: 2,
    needs: {
      OptionalFirstInScope: {y: 'a.n.m'},
      ReadInCalledFunction: {y: 'a.n.m'},
      ReadOfProps: {y: 'a.n.m'},
    },
    slots: {OptionalFirstInScope: 5, ReadInCalledFunction: 7, ReadOfProps: 5},
  },
);

export const renderTheNext = (_: 1) => walk.step();

/** The compiler takes each component. */
export const takesEachComponent = () => !walk.getProblem().startsWith('the compiler takes');

/** Compiled components throw for a missing part exactly when they did, and see each part that changes. */
export const rendersTheSame = () => walk.getProblem() === '' || !takesEachComponent();
