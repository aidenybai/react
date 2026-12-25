// A refinement of a model whose `.cfg` gives a constant a set of strings. The model itself checks, and the
// refinement stops in its first state with "Attempted to apply function: ... to argument "e", which is
// not in the domain of the function".
const on = {x: false, y: false};
export const turnOn = (name: 'x' | 'y') => {
  on[name] = true;
};
/** @refines ./Names.tla */
export const refinesNames = () => ({on: {x: on.x, y: on.y}});
