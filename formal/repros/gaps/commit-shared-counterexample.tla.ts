/**
 * tla-ts finds the wrong state at once, but prints an object of a counterexample again for each way
 * that leads to it. So these 18 small objects take 375 MB and half a minute, and with a few more it
 * doesn't end. The fibers of React are such objects. Workaround: keep them in a private field of a
 * class, which a counterexample leaves out.
 */
interface Pair {
  left: Pair | null;
  right: Pair | null;
}
let count = 0;
let pair: Pair = {left: null, right: null};
for (let depth = 0; depth < 18; depth++) pair = {left: pair, right: pair};

export const add = () => {
  if (count === 1) return;
  count++;
  pair = {left: pair, right: null};
};

export const isSmall = () => count < 1;
