/**
 * An async export that writes nothing of its own module, only what a function of another module
 * writes, counts as a function that changes nothing. When it does change something in the first
 * state, tla-ts says so. When it does so only later, as here, tla-ts reports nothing and leaves the
 * step out: "No error has been found", with 2 states. Node reaches `isDone` with `start()`,
 * `await step()` and `finish()`, and so does tla-ts when `step` is `() => void pass()`.
 * Workaround: the step writes a `let` of its own module too, before the first `await`.
 */
import {inbox, outbox, pass} from './devtools-async-step.ts';

let isStarted = false;
let isDone = false;

export const start = () => {
  if (isStarted) return;
  isStarted = true;
  inbox.push(1);
};
export const step = async () => {
  await pass();
};
export const finish = () => {
  if (outbox.length > 0) isDone = true;
};

/** Must fail after `start`, `step` and `finish`. */
export const neverFinishes = () => !isDone;
