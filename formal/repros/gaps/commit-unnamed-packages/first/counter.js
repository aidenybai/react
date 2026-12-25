let count = 0;
export const increment = () => {
  count = Math.min(count + 1, 2);
};
export const read = () => count;
