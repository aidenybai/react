/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The event loop under React: a clock, timers, macrotasks and microtasks that
 * do nothing on their own. The model decides what runs next, so tla-ts explores
 * every order.
 *
 * Import it before any module of React. `Scheduler.js` and the host configs
 * keep the globals that they find when they load.
 */
type Callback = (...args: Array<any>) => void;

interface Timer {
  readonly id: number;
  readonly at: number;
  readonly run: () => void;
}

let nextId = 1;
/** Reads of the clock left in this task before the browser wants to paint. */
let budget = Infinity;

export const world = {
  now: 0,
  tasks: [] as Array<Timer>,
  timers: [] as Array<Timer>,
  microtasks: [] as Array<() => void>,
  /** What `reportError` got, in order. */
  errors: [] as Array<unknown>,

  /** Runs the microtasks that wait, and those that they add. */
  runMicrotasks(): void {
    for (let task = world.microtasks.shift(); task !== undefined; task = world.microtasks.shift())
      task();
  },

  /**
   * Asks `Scheduler.js` to yield, as the browser does before a paint. The
   * module that loads the scheduler sets it. The clock stays, so a yield adds no
   * states that differ in the time only. Use `advance` for what depends on time.
   */
  requestPaint: (() => {}) as () => void,

  /**
   * How many more tasks may yield early. Each yield can take a new id from the
   * counter of `Scheduler.js`, so without a bound the states never end.
   */
  yields: 2,

  /** Lets time pass without firing timers, such as while a handler is busy. */
  advance(milliseconds: number): void {
    world.now += milliseconds;
  },

  /**
   * Runs the macrotask at `index`, then the microtasks. After `reads` reads of
   * the clock the browser wants to paint, so each number is another point at
   * which concurrent rendering yields. Without it, or with no `yields` left, a
   * render never yields.
   */
  runTask(index: number = 0, reads: number = Infinity): boolean {
    const task = world.tasks[index];
    if (task === undefined) return false;
    if (reads !== Infinity && world.yields-- === 0) {
      world.yields = 0;
      return false;
    }
    world.tasks = world.tasks.filter(other => other !== task);
    budget = reads;
    try {
      task.run();
    } finally {
      budget = Infinity;
      world.runMicrotasks();
    }
    return true;
  },

  /** Moves the clock to the next timer and fires it, then the microtasks. */
  runTimer(): boolean {
    let next: Timer | undefined;
    for (const timer of world.timers) if (next === undefined || timer.at < next.at) next = timer;
    if (next === undefined) return false;
    world.timers = world.timers.filter(other => other !== next);
    world.now = Math.max(world.now, next.at);
    try {
      next.run();
    } finally {
      world.runMicrotasks();
    }
    return true;
  },

  /** Runs an event handler of the browser or of the user, then the microtasks. */
  event<A>(run: () => A): A {
    try {
      return run();
    } finally {
      world.runMicrotasks();
    }
  },

  /** Runs macrotasks, first in first out, until none is left. Leaves the timers. */
  settle(limit: number = 100): void {
    for (let count = 0; world.tasks.length > 0; count++) {
      if (count === limit) throw new Error(`The world has work after ${limit} tasks`);
      world.runTask();
    }
  },

  get idle(): boolean {
    return world.tasks.length === 0 && world.microtasks.length === 0;
  },
};

const remove = (id: unknown): void => {
  world.tasks = world.tasks.filter(task => task.id !== id);
  world.timers = world.timers.filter(timer => timer.id !== id);
};

Object.assign(globalThis, {
  setTimeout: (callback: Callback, delay: number = 0, ...args: Array<unknown>) => {
    const id = nextId++;
    world.timers.push({id, at: world.now + Math.max(0, delay), run: () => callback(...args)});
    return id;
  },
  clearTimeout: remove,
  setImmediate: (callback: Callback, ...args: Array<unknown>) => {
    // The smallest free id, below those of timers: a counter would make each yield a new state.
    let id = -1;
    while (world.tasks.some(task => task.id === id)) id--;
    world.tasks.push({id, at: world.now, run: () => callback(...args)});
    return id;
  },
  clearImmediate: remove,
  queueMicrotask: (callback: () => void) => {
    world.microtasks.push(callback);
  },
  reportError: (error: unknown) => {
    world.errors.push(error);
  },
});
Object.defineProperty(globalThis, 'performance', {
  configurable: true,
  writable: true,
  value: {
    now: (): number => {
      budget--;
      if (budget === 0) world.requestPaint();
      return world.now;
    },
  },
});

/**
 * Fails the check with `message` unless `condition` holds. tla-ts ignores the
 * boolean that a check with parameters returns, so a law throws instead.
 */
export const check = (condition: boolean, message: string): void => {
  if (!condition) throw new Error(message);
};
