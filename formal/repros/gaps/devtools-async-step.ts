/** The other module of `devtools-async-step.tla.ts`. */
export const inbox: Array<number> = [];
export const outbox: Array<number> = [];
export const pass = async () => {
  await null;
  if (inbox.length > 0) outbox.push(inbox.shift()!);
};
