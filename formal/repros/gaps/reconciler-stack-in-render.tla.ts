/**
 * Reads the stack of an error in an action, as React does to describe a component after an error.
 * Node runs it. tla-ts stops: "can't tell the location Node gives this file". In React's modules it
 * also says "can't tell the position V8 gives this frame" and "can't tell the constructor name V8
 * gives this object".
 */
let stack = '';

export const read = () => {
  stack = new Error('refused').stack!;
};

export const hasStack = () => stack === '' || stack.startsWith('Error: refused');
