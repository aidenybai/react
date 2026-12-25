// `tla flight-snapshot.tla.ts` stops with "tla-ts can't keep an object of class builtin in a model's state yet".
// Node runs it: `use` after `save` sees 7. Expected: no error, 3 states.
import {AsyncLocalStorage} from 'node:async_hooks';
const store = new AsyncLocalStorage<number>();
let inside: any = null;
let seen = 0;
export const save = () => {
  if (inside === null) inside = store.run(7, () => AsyncLocalStorage.snapshot());
};
export const use = () => {
  if (inside !== null) seen = inside(() => store.getStore());
};
export const ok = () => seen === 0 || seen === 7;
