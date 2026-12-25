/**
 * The spec has a constant `Slots`. TLC in Java passes the `.tla`, and tla-ts passes it alone too. With
 * this refinement it stops: "Multiply-defined symbol 'Slots': this definition or declaration conflicts
 * with the one at ... of module ESRuntime". Any name that tla-ts uses itself does that.
 */
let count = 0;

export const add = () => {
  if (count < 2) count++;
};

/** @refines ./domConstantName.tla */
export const refines = () => ({count});
