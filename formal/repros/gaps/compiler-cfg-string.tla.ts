// `tla compiler-cfg-string.tla.ts` stops with "Attempted to apply function ... to argument "c", which is not in the
// domain of the function", whose printed domain has "c". With numbers in place of the strings it passes.
// Expected: 16 states and no error.
let known: string[] = [];
export const add = (i: 'a' | 'b' | 'c' | 'd') => {
  if (!known.includes(i)) known = [...known, i].sort();
};
/** @refines ./compilerCfgString.tla */
export const r = () => ({known: new Set(known)});
