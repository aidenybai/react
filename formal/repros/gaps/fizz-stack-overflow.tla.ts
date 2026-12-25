// JavaScript throws a `RangeError` when functions call each other too deeply, and Fizz catches it to go
// on with an empty stack. The check stops here with "tla-ts can't check this program within the stack",
// where Node gives the function its error.
let result = 'none';
const recurse = (): number => 1 + recurse();
export const overflow = () => {
  if (result !== 'none') return;
  try {
    recurse();
  } catch (error) {
    result = error instanceof RangeError ? 'RangeError' : 'other';
  }
};
export const isRangeError = () => result !== 'other';
