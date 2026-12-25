/**
 * The Prioritized Task Scheduling API of a browser, on the clock of `World.ts`:
 * `scheduler.postTask` and `TaskController`. Import it before `SchedulerPostTask.js`.
 */
import {world} from '../../src/World.ts';

interface PostedTask {
  readonly priority: string;
  readonly at: number;
  readonly signal: Signal;
  readonly run: () => void;
}

/** A promise that settles at once, as the end of a task runs the microtasks. */
class Promised {
  outcome: 'pending' | 'fulfilled' | 'rejected' = 'pending';
  onFulfilled: (() => void) | null = null;
  onRejected: ((error: unknown) => void) | null = null;
  next: Promised | null = null;

  then(callback: () => void): Promised {
    this.onFulfilled = callback;
    return (this.next = new Promised());
  }

  catch(callback: (error: unknown) => void): Promised {
    this.onRejected = callback;
    return (this.next = new Promised());
  }

  reject(error: unknown): void {
    this.outcome = 'rejected';
    if (this.onRejected !== null) this.onRejected(error);
    else if (this.next !== null) this.next.reject(error);
    else host.unhandled++;
  }

  fulfill(): void {
    this.outcome = 'fulfilled';
    if (this.onFulfilled === null) return;
    try {
      this.onFulfilled();
    } catch (error) {
      this.next!.reject(error);
    }
  }
}

class Signal {
  readonly priority: string;
  isAborted = false;

  constructor(priority: string) {
    this.priority = priority;
  }
}

class TaskController {
  readonly signal: Signal;

  constructor({priority}: {priority: string}) {
    this.signal = new Signal(priority);
  }

  abort(): void {
    if (this.signal.isAborted) return;
    this.signal.isAborted = true;
    const gone = host.tasks.filter(task => task.signal === this.signal);
    host.tasks = host.tasks.filter(task => task.signal !== this.signal);
    for (const task of gone) task.reject('AbortError');
  }
}

const post = (run: () => void, signal: Signal, delay: number, isFirst: boolean): Promised => {
  const promise = new Promised();
  const reject = (error: unknown) => promise.reject(error);
  if (signal.isAborted) {
    // The caller adds its `catch` first.
    host.rejections.push(() => reject('AbortError'));
    return promise;
  }
  const task = {
    priority: signal.priority,
    at: world.now + delay,
    signal,
    reject,
    run: () => {
      try {
        run();
      } catch (error) {
        reject(error);
        return;
      }
      promise.fulfill();
    },
  };
  if (isFirst) host.tasks.unshift(task);
  else host.tasks.push(task);
  return promise;
};

const priorities = ['user-blocking', 'user-visible', 'background'];

export const host = {
  tasks: [] as Array<PostedTask & {readonly reject: (error: unknown) => void}>,
  rejections: [] as Array<() => void>,
  unhandled: 0,

  /** Runs the oldest task of the highest priority. */
  run(): boolean {
    for (const priority of priorities) {
      const task = host.tasks.find(other => other.priority === priority && other.at <= world.now);
      if (task === undefined) continue;
      host.tasks = host.tasks.filter(other => other !== task);
      task.run();
      for (const reject of host.rejections.splice(0)) reject();
      return true;
    }
    return false;
  },
};

export const api: any = {
  postTask: (run: () => void, {signal, delay = 0}: {signal: Signal; delay?: number}) =>
    post(run, signal, delay, false),
};

/** Newer browsers have `scheduler.yield`, whose continuation goes before other tasks. */
export const addYield = () => {
  api.yield = ({signal}: {signal: Signal}) => post(() => {}, signal, 0, true);
};

Object.assign(globalThis, {
  window: {performance: globalThis.performance, setTimeout: globalThis.setTimeout},
  scheduler: api,
  TaskController,
});
