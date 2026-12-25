/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * A render changes the state of the modules, so tla-ts takes a law that renders for an action, and
 * would check it again in each state that a case leaves behind. One case in each run is enough.
 */
export const law = {hasRun: false};

/** Whether the case that asks is the first one. */
export const isFirst = (): boolean => {
  if (law.hasRun) return false;
  law.hasRun = true;
  return true;
};
