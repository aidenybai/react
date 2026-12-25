// `tla compiler-cfg-definition.tla.ts` stops with "The configuration file substitutes for Items with the
// undefined identifier Few", though the module defines `Few`. `tla compilerCfgDefinition.tla` and the Java
// TLC take the same `.cfg`. With `Items = {1}` in place of `Items <- Few` it passes.
// Expected: 1 state and no error.
let item = 1;
export const keep = () => {
  item = 1;
};
/** @refines ./compilerCfgDefinition.tla */
export const r = () => ({item});
