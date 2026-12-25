/**
 * The tag needs a function and the name of another: `@leadsTo isDone`. This export has neither, and
 * the check passes without a word, though the property is false. An error or a warning would help.
 */
let count = 0;

export const add = () => {
  if (count < 2) count++;
};

/** @leadsTo */
export const reachesThree = [() => count === 0, () => count === 3];
