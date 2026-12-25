/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The time of a page: `performance.now`, timers and frames. They run when the clock passes them. */
export class Clock {
  now: number;
  private timers: Array<{due: number; run: () => void}> = [];

  private readonly onRun: () => void;

  /** `onRun` is called after the timers of each moment. */
  constructor(now: number, onRun: () => void) {
    this.now = now;
    this.onRun = onRun;
  }
  /** Puts the clock in place of the one of the browser. */
  install(): void {
    const outer = globalThis as any;
    const later = (run: () => void, delay: number = 0) => {
      const timer = {due: this.now + Math.max(0, delay), run};
      this.timers.push(timer);
      return timer;
    };
    outer.performance = {now: () => this.now};
    outer.setTimeout = later;
    outer.clearTimeout = (timer: unknown) => {
      this.timers = this.timers.filter(other => other !== timer);
    };
    outer.requestAnimationFrame = (run: () => void) => later(run, 16);
  }
  get isIdle(): boolean {
    return this.timers.length === 0;
  }
  /** Lets time pass, and runs what is due on the way. */
  advance(time: number): void {
    const end = this.now + time;
    while (true) {
      let next: {due: number; run: () => void} | undefined;
      for (const timer of this.timers) {
        if (timer.due <= end && (next === undefined || timer.due < next.due)) next = timer;
      }
      if (next === undefined) break;
      this.timers = this.timers.filter(timer => timer !== next);
      this.now = Math.max(this.now, next.due);
      next.run();
      // A frame paints after all of its callbacks.
      if (!this.timers.some(({due}) => due <= this.now)) this.onRun();
    }
    this.now = end;
  }
}
