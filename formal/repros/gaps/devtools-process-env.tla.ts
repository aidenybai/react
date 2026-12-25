/**
 * tla-ts takes `process.env.NAME` for `undefined`, also when the module declares or imports a
 * `process` of its own. `process.env['NAME']` is right. A stand-in for the module `process`, which
 * `react-devtools-core/src/editor.js` imports, can't have variables then.
 */
const process: {env: Record<string, string>} = {env: {}};
let isMissing = false;

export const read = (name: 'vim' | 'atom') => {
  process.env.EDITOR = name;
  isMissing = process.env.EDITOR === undefined;
};

/** Holds in Node, and fails after `read` in tla-ts. */
export const isThere = () => !isMissing;
