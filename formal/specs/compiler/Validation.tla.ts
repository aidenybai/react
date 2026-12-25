// @heap 7500
// @timeout 900
// @mutant babel-plugin-react-compiler/src/Validation/ValidateHooksUsage.js :: export function validateHooksUsage(fn) { => export function validateHooksUsage(fn) { return;
// @mutant babel-plugin-react-compiler/src/Validation/ValidateNoRefAccessInRender.js :: export function validateNoRefAccessInRender(fn) { => export function validateNoRefAccessInRender(fn) { return;
// @mutant babel-plugin-react-compiler/src/Validation/ValidateNoSetStateInRender.js :: export function validateNoSetStateInRender(fn) { => export function validateNoSetStateInRender(fn) { return;
// @mutant babel-plugin-react-compiler/src/Entrypoint/Pipeline.js :: env.logErrors(validateNoSetStateInEffects(hir, env)); => ;
// @mutant babel-plugin-react-compiler/src/Entrypoint/Pipeline.js :: validateLocalsNotReassignedAfterRender(hir); => ;
import {makeWalk} from './walk.ts';
import {acts, checkPlace, type Act} from './validations.ts';

const all: ReadonlyArray<readonly [Act, 'render' | 'handler' | 'effect']> = [
  // The first five are those that notice a mutant.
  ['callHook', 'handler'],
  ['readRef', 'render'],
  ['setState', 'render'],
  ['setStateInEffect', 'effect'],
  ['assignLocal', 'handler'],
  ...(Object.keys(acts) as Array<Act>).map(act => [act, 'render'] as const),
  ...(Object.keys(acts) as Array<Act>).map(act => [act, 'handler'] as const),
];
const cases = [...new Map(all.map(own => [own.join(), own])).values()];
const walk = makeWalk(
  cases.map(
    ([act, place]) =>
      () =>
        checkPlace(act, place),
  ),
);

export const compileTheNext = (_: 1) => walk.step();

/** The compiler reports a component exactly when it does something in a place where that is wrong. */
export const reportsWhatIsWrong = () => walk.getProblem() === '';
