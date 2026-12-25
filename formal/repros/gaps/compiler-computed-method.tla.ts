// `tla compiler-computed-method.tla.ts` stops with "tla-ts can't call a function that its script names
// nowhere else". Node calls `Call`. With `visitor.Call(1)` in place of the computed name it passes.
let count = 0;
const visitor: Record<string, (by: number) => void> = {
  Call(by) {
    count = (count + by) % 3;
  },
};
const getName = (text: string) => text.slice(1);
export const visit = () => visitor[getName('.Call')](1);
export const isSmall = () => count < 3;
