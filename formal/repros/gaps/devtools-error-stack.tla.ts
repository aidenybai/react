/**
 * tla-ts refuses to read `Error.stack`: "tla-ts can't tell the location Node gives
 * this file". Code that takes names from stacks, such as `inspectHooks` of
 * `react-debug-tools`, can't be checked, and neither can a component that throws:
 * React makes a component stack from `Error.stack`.
 */
let isRead = false;

export const read = () => {
  const getStack = () => String(new Error('message').stack);
  isRead = getStack().includes('getStack');
};

/** Must fail after `read`: Node has the function in the stack. */
export const neverReadsTheName = () => !isRead;
