/**
 * `addEventListener('abort', …, {signal})` of an `AbortSignal`, which removes the listener
 * when the other signal aborts: "tla-ts can't run the host's AbortSignal".
 */
const app = new AbortController();
const request = new AbortController();
let isHeard = false;
app.signal.addEventListener('abort', () => void (isHeard = true), {signal: request.signal});

export const end = () => {
  request.abort();
  app.abort();
};
export const isRemoved = () => !isHeard;
