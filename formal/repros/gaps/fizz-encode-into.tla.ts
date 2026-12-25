// `TextEncoder.encode` runs, and `TextEncoder.encodeInto` stops the check with "tla-ts can't run the
// host's TextEncoder, which JS.tla leaves out". Fizz writes every string on Node with it.
let written = 0;
export const encode = () => {
  written = new TextEncoder().encodeInto('é', new Uint8Array(4)).written;
};
export const isRight = () => written === 0 || written === 2;
