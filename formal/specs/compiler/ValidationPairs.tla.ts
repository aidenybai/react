// @heap 7500
// @timeout 900
// @mutant babel-plugin-react-compiler/src/Validation/ValidateExhaustiveDependencies.js :: export function validateExhaustiveDependencies(fn) { => export function validateExhaustiveDependencies(fn) { return;
// @mutant babel-plugin-react-compiler/src/Validation/ValidateNoCapitalizedCalls.js :: export function validateNoCapitalizedCalls(fn) { => export function validateNoCapitalizedCalls(fn) { return;
// @mutant babel-plugin-react-compiler/src/Validation/ValidateNoDerivedComputationsInEffects.js :: export function validateNoDerivedComputationsInEffects(fn) { => export function validateNoDerivedComputationsInEffects(fn) { return;
// @mutant babel-plugin-react-compiler/src/Validation/ValidateNoFreezingKnownMutableFunctions.js :: export function validateNoFreezingKnownMutableFunctions(fn) { => export function validateNoFreezingKnownMutableFunctions(fn) { return;
// @mutant babel-plugin-react-compiler/src/Validation/ValidateUseMemo.js :: export function validateUseMemo(fn) { => export function validateUseMemo(fn) { return;
// @mutant babel-plugin-react-compiler/src/Entrypoint/Pipeline.js :: env.logErrors(validateNoJSXInTryStatement(hir)); => ;
// @mutant babel-plugin-react-compiler/src/Entrypoint/Pipeline.js :: env.logErrors(validateStaticComponents(hir)); => ;
// @mutant babel-plugin-react-compiler/src/Entrypoint/Pipeline.js :: env.logErrors(validateNoDerivedComputationsInEffects_exp(hir)); => ;
// @mutant babel-plugin-react-compiler/src/Entrypoint/Pipeline.js :: validatePreservedManualMemoization(reactiveFunction); => ;
import './order.ts';
import {makeWalk} from './walk.ts';
import {checkDependencies, checkPair, pairs} from './validations.ts';

const rules = Object.keys(pairs) as Array<keyof typeof pairs>;
// What breaks a rule comes first, as that notices a mutant.
const walk = makeWalk([
  () => checkDependencies('part', 'p.n, a'),
  ...rules.map(rule => () => checkPair(rule, true)),
  ...rules.map(rule => () => checkPair(rule, false)),
  () => checkDependencies('both', 'a'),
  () => checkDependencies('both', 'a, b'),
  () => checkDependencies('part', 'p.n'),
]);
export const compileTheNext = (_: 1) => walk.step();

/**
 * The compiler reports the body that breaks a rule, and not the one next to it. It reports a `useMemo`
 * with a dependency that is missing or that nothing reads.
 */
export const tellsApart = () => walk.getProblem() === '';
