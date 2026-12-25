/**
 * `tla isomorphic-files/Negative.tla` passes, and this check fails with
 * "undefined identifier SomeSteps": the `.cfg` of a refined spec can't replace a
 * constant by an operator of the spec. A set with a negative number has no other
 * way into a `.cfg`.
 *
 * Workaround: constants whose values a `.cfg` can write.
 */
let total = 0;

export const go = (step: -1 | 1) => {
  if (total === 0) total = step;
};

/** @refines ./isomorphic-files/Negative.tla */
export const refines = () => ({total});
