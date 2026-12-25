// Reading `error.stack` stops the check with "tla-ts can't tell the location Node gives this file". React
// makes each line of a component stack from the stack of an error.
let text = '';
export const run = () => {
  if (text !== '') return;
  try {
    throw new Error('x');
  } catch (error: any) {
    text = error.stack;
  }
};
export const isStack = () => text === '' || text.startsWith('Error: x');
