// Node takes the check: "a" is before "log". tla-ts stops with "tla-ts can't model a value the host's
// Intl table leaves out" as "log" comes from a computation. With 'log' in its place it passes.
export const compares = (_: 1) => {
  const word = 'my log'.slice(3);
  if ('a'.localeCompare(word) !== -1) throw new Error('wrong');
};
