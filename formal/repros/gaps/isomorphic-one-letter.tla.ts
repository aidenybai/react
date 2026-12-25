/**
 * The check fails with "Attempted to apply function (... "}" :> 125 ...) to
 * argument "...", which is not in the domain of the function": the table of
 * characters has the letter, and the lookup misses it. It passes when the
 * constants of the refined spec are "left" and "right" in place of "a" and "b".
 *
 * Workaround: no constants of one character in the `.cfg` of a refined spec.
 */
let name = 'none';

export const go = (next: 'a' | 'b') => {
  name = next;
};

/** @refines ./isomorphic-files/Letter.tla */
export const refines = () => ({name});
