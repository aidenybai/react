/**
 * A constant that the configuration of a refined module replaces with a
 * definition (`Limit <- Two`) is not found: "The configuration file substitutes
 * for Limit with the undefined identifier Two". `tla` alone accepts the same
 * module and configuration. Workaround: constants with plain values only.
 */
let count = 0;

export const add = () => {
  if (count < 2) count++;
};

/** @refines ./devtools_substitution.tla */
export const refines = () => ({count});
