/**
 * `import()` of a name that isn't a literal: "tla-ts can't import a module other than a
 * file that a string names". React's client for native modules imports the address
 * that the server sent.
 */
const names = ['../../host/webpack.js'];
let isLoaded = false;

/** @fair */
export const load = () => {
  void import(names[0]).then(() => {
    isLoaded = true;
  });
};
/** @eventually */
export const loads = () => isLoaded;
