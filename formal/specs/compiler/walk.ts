/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

export interface Walk {
  readonly step: () => void;
  readonly getProblem: () => string;
}
/**
 * One check for each state, as tla-ts gets slower with all that an action has made. A check that fails
 * is a state too: a mutant takes six minutes when it ends in an exception.
 */
export const makeWalk = (checks: ReadonlyArray<() => void>): Walk => {
  let next = 0;
  let problem = '';
  return {
    step: () => {
      if (next === checks.length || problem !== '') return;
      try {
        checks[next]();
      } catch (error) {
        problem = (error as Error).message;
      }
      next++;
    },
    getProblem: () => problem,
  };
};
