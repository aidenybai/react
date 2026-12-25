/**
 * The spec has a function of strings, and the mapping gives an object with these keys. TLC in Java
 * passes the `.tla`. With "left" and "right" in place of "a" and "b", tla-ts passes too. With one
 * letter it says that "a" isn't in the domain of the function.
 */
const count = {a: 0, b: 0};

export const add = (name: 'a' | 'b') => {
  count[name] = 1;
};

/** @refines ./reconcilerOneLetterNames.tla */
export const refines = () => ({count: {a: count.a, b: count.b}});
