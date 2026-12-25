// A refinement of a model that gets its constant from a module that it extends. The model itself checks, and
// the refinement stops with "Substitution missing for symbol Count".
let n = 0;
export const add = () => {
  if (n < 3) n++;
};
/** @refines ./Counter.tla */
export const refinesCounter = () => ({n});
