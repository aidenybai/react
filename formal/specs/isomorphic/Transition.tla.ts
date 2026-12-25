// @mutant react/src/ReactStartTransition.js :: onStartTransitionFinish(currentTransition, returnValue); => onStartTransitionFinish(prevTransition ?? currentTransition, returnValue);
// @mutant react/src/ReactStartTransition.js :: prevTransition.types = currentTransition.types; => ;
// @mutant react/src/ReactTransitionType.js :: transitionTypes.indexOf(type) === -1 => true
// @mutant react/src/ReactStartTransition.js :: returnValue.then(noop, reportGlobalError); => returnValue.then(noop, noop);
import './ConsoleHost.ts';
import {check, world} from '../../src/World.ts';
import {startTransition} from '../../.source/isomorphic-dev/packages/react/src/ReactStartTransition.js';
import {addTransitionType} from '../../.source/isomorphic-dev/packages/react/src/ReactTransitionType.js';
import InternalsClient from '../../.source/isomorphic-dev/packages/react/src/ReactSharedInternalsClient.js';

type Step = 'open' | 'red' | 'blue' | 'return' | 'async' | 'throw' | 'resolve' | 'reject';
interface Last {
  readonly depth: number;
  readonly isAsync: boolean;
  readonly types: Array<string>;
}

const Internals = InternalsClient as any;
const limit = 5;
const error = new Error('of a scope');
let warnings = 0;
let last: Last = {depth: 0, isAsync: false, types: []};
let depth = 0;

console.error = () => {
  warnings++;
};
Internals.S = ({types}: {types: Array<string> | null}, value: unknown) => {
  last = {depth: Math.max(depth, 1), isAsync: value !== undefined, types: [...(types ?? [])]};
};

/**
 * Scopes are synchronous, so nothing can happen between the calls of this
 * module in one. Each check runs all steps again, and looks in the last one.
 */
const run = (steps: ReadonlyArray<Step>) => {
  const promises: Array<{resolve: () => void; reject: (reason: unknown) => void}> = [];
  let next = 0;
  let seen: any;
  world.errors.length = 0;
  warnings = 0;
  depth = 0;
  last = {depth: 0, isAsync: false, types: []};
  const look = () => {
    const open: Array<Array<string>> = [];
    for (const transition of transitions) open.push([...(transition.types ?? [])]);
    seen = {
      open,
      pending: Internals.asyncTransitions,
      last,
      reports: world.errors.length,
      warnings,
    };
  };
  const transitions: Array<{types: Array<string> | null}> = [];
  /** Runs the steps of one scope. */
  const play = (): any => {
    while (true) {
      if (next === steps.length) {
        next++;
        look();
      }
      if (next > steps.length) return undefined;
      const step = steps[next++];
      if (step === 'open') {
        const outer = Internals.T;
        depth++;
        startTransition(() => {
          transitions.push(Internals.T);
          try {
            return play();
          } finally {
            transitions.pop();
          }
        });
        depth--;
        check(Internals.T === outer, 'The outer transition is back');
      } else if (step === 'red' || step === 'blue') addTransitionType(step);
      else if (step === 'return') return undefined;
      else if (step === 'throw') throw error;
      else if (step === 'async') {
        const callbacks: Array<[() => void, (reason: unknown) => void]> = [];
        promises.push({
          resolve: () => callbacks.forEach(([resolve]) => resolve()),
          reject: reason => callbacks.forEach(([, reject]) => reject(reason)),
        });
        return {then: (...pair: [any, any]) => void callbacks.push(pair)};
      } else {
        const promise = promises.shift()!;
        if (step === 'resolve') promise.resolve();
        else promise.reject(error);
      }
    }
  };
  play();
  for (const promise of promises) promise.resolve();
  return seen;
};

const steps: Array<Step> = [];
let nesting = 0;
let promises = 0;
let state = run(steps);

export const step = (next: Step) => {
  if (steps.length === limit) return;
  if (next === 'return' || next === 'throw' || next === 'async') {
    if (nesting === 0) return;
    nesting--;
    if (next === 'async') promises++;
  } else if (next === 'resolve' || next === 'reject') {
    if (promises === 0) return;
    promises--;
  } else if (next === 'open') nesting++;
  steps.push(next);
  state = run(steps);
};

/** Every error is reported once, now or when the promise rejects. */
export const reportsEachError = () =>
  state.reports === steps.filter(step => step === 'throw' || step === 'reject').length;

export const leavesNothing = () => Internals.T === null && Internals.asyncTransitions === 0;

/** The innermost scope has every type that was added. */
const added = (open: Array<Array<string>>) => open[open.length - 1] ?? [];

/** @refines ./Transition.tla */
export const refinesTransition = () => ({...state, added: added(state.open)});
