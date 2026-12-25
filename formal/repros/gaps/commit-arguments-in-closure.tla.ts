/**
 * A closure from a function that uses `arguments` can't be in the state: "tla-ts can't keep an object
 * of class arguments in a model's state yet". The function has to be in sloppy mode, as CommonJS is;
 * in a module it works. `art/core/class.js` makes the classes of `art` this way. Workaround: a model
 * of the module without `arguments`.
 */
import createCounter from './commit-arguments/counter.cjs';

const counter = createCounter(0);

export const add = () => {
  if (counter.read() < 2) counter.add();
};

export const isSmall = () => counter.read() <= 2;
