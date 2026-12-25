/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/**
 * For repros: import it first. A repro exits with 1 while its bug is there and with 0 when it
 * is gone. When something else goes wrong it says so and exits with 2.
 */
export const FAILED = 2;

let receiveError = (error: unknown): void => {
  const text = error instanceof Error ? error.stack ?? error.message : String(error);
  process.stderr.write(`The repro does not get to its bug: ${text}\n`);
  process.exit(FAILED);
};
process.on('uncaughtException', error => receiveError(error));

/** For a bug that throws where no one catches it. Returns the messages so far. */
export const collectErrors = (): ReadonlyArray<string> => {
  const messages: Array<string> = [];
  receiveError = error => {
    messages.push(error instanceof Error ? error.message : String(error));
  };
  return messages;
};

const {setTimeout: startTimer, clearTimeout: stopTimer} = globalThis;
const {setImmediate: startTask, clearImmediate: stopTask} = globalThis;
/** The delay of each timer and task that has yet to run. */
const pending = new Map<unknown, number>();

const track = (start: (run: () => void) => unknown, delay: number, run: () => void): any => {
  const handle = start(() => {
    pending.delete(handle);
    run();
  });
  pending.set(handle, delay);
  return handle;
};
const scheduling = {
  setTimeout: (run: (...args: Array<unknown>) => void, delay = 0, ...args: Array<unknown>) =>
    track(
      next => startTimer(next, delay),
      delay,
      () => run(...args),
    ),
  setImmediate: (run: (...args: Array<unknown>) => void, ...args: Array<unknown>) =>
    track(startTask, 0, () => run(...args)),
  clearTimeout: (handle: any) => {
    pending.delete(handle);
    stopTimer(handle);
  },
  clearImmediate: (handle: any) => {
    pending.delete(handle);
    stopTask(handle);
  },
  requestAnimationFrame: (run: (time: number) => void) =>
    scheduling.setTimeout(() => run(performance.now()), 16),
  cancelAnimationFrame: (handle: unknown) => scheduling.clearTimeout(handle),
};
/** Makes `target` use timers that `settle` knows. */
export const trackTimers = (target: object): void => {
  for (const [name, value] of Object.entries(scheduling))
    Object.defineProperty(target, name, {value, configurable: true, writable: true});
};
trackTimers(globalThis);

const limit = 20_000;
const takeTurn = () => new Promise<void>(resolve => startTimer(() => startTask(resolve), 0));

/**
 * Waits until nothing is left to run, however slow the machine is, except for timers of a
 * second and more: DevTools polls with those.
 */
export const settle = async (): Promise<void> => {
  const start = performance.now();
  for (let quiet = 0; quiet < 3; quiet++) {
    await takeTurn();
    if ([...pending.values()].some(delay => delay < 1000)) quiet = -1;
    if (performance.now() - start > limit) throw new Error('something runs again and again');
  }
};

/** Waits until `get` returns something, and returns it. */
export const until = async <Value>(
  what: string,
  get: () => Value | null | undefined | false,
): Promise<Value> => {
  const start = performance.now();
  for (;;) {
    const value = get();
    if (value !== null && value !== undefined && value !== false) return value;
    if (performance.now() - start > limit) throw new Error(`${what}: this never happens`);
    await new Promise<void>(resolve => startTimer(resolve, 5));
  }
};

/** For what must hold before the repro can tell anything. */
export const check = (condition: boolean, what: string): void => {
  if (!condition) throw new Error(what);
};

/** Ends the repro. Without `bug` it is undecided whether this is one. What is neither right nor the bug is a failure of the repro. */
export const finish = (seen: string, right: string, broken: string, bug?: string): never => {
  check(
    seen === right || seen === broken,
    `${JSON.stringify(seen)} is neither ${JSON.stringify(right)} nor the bug, ${JSON.stringify(
      broken,
    )}`,
  );
  process.stdout.write(
    seen !== broken ? 'ok\n' : bug === undefined ? 'It is so.\n' : `BUG: ${bug}\n`,
  );
  process.exit(seen === broken ? 1 : 0);
};
