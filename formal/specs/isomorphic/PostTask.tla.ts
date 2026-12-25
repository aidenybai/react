// @mutant scheduler/src/forks/SchedulerPostTask.js :: signal: node._controller.signal, => signal: new TaskController({priority: postTaskPriority}).signal,
// @mutant scheduler/src/forks/SchedulerPostTask.js :: deadline = getCurrentTime() + yieldInterval; => ;
// @mutant scheduler/src/forks/SchedulerPostTask.js :: controller.abort(); => ;
// @mutant scheduler/src/forks/SchedulerPostTask.js :: throw error; => return;
import {check, world} from '../../src/World.ts';
import {addYield, host} from './PostTaskHost.ts';
import * as Scheduler from '../../.source/client/packages/scheduler/src/forks/SchedulerPostTask.js';

type Kind = 'plain' | 'yields' | 'throws' | 'cancelsItself' | 'nests';
type Priority = 1 | 3 | 5;

const limit = 2;
const tasks: Array<{
  readonly start: number;
  readonly node: any;
  kind: Kind;
  state: 'waits' | 'continues' | 'done' | 'cancelled';
}> = [];
let thrown = 0;
let reported = 0;
let hasYield = false;

const call = (index: number, priority: Priority): any => {
  const task = tasks[index];
  check(task.state === 'waits' || task.state === 'continues', 'A task runs again');
  check(world.now >= task.start, 'A task runs before its delay is over');
  check(Scheduler.unstable_getCurrentPriorityLevel() === priority, 'The priority of the task');
  check(!Scheduler.unstable_shouldYield(), 'A task has some time');
  world.advance(5);
  check(Scheduler.unstable_shouldYield(), 'A task yields after 5 ms');
  switch (task.kind) {
    case 'yields':
      task.kind = 'plain';
      task.state = 'continues';
      return () => call(index, priority);
    case 'cancelsItself':
      task.state = 'cancelled';
      Scheduler.unstable_cancelCallback(task.node);
      return () => call(index, priority);
    case 'throws':
      task.state = 'done';
      thrown++;
      throw task;
    case 'nests':
      Scheduler.unstable_runWithPriority(1, () => {
        check(Scheduler.unstable_getCurrentPriorityLevel() === 1, 'runWithPriority');
        Scheduler.unstable_next(() => {
          check(Scheduler.unstable_getCurrentPriorityLevel() === 3, 'next');
        });
      });
      check(Scheduler.unstable_getCurrentPriorityLevel() === priority, 'The priority is back');
  }
  task.state = 'done';
};

export const schedule = (priority: Priority, isDelayed: boolean, kind: Kind) => {
  if (tasks.length === limit || (isDelayed && kind !== 'plain')) return;
  const index = tasks.length;
  const delay = isDelayed ? 10 : 0;
  const node = Scheduler.unstable_scheduleCallback(
    priority,
    () => call(index, priority),
    isDelayed ? {delay} : undefined,
  );
  tasks.push({start: world.now + delay, node, kind, state: 'waits'});
};

export const cancel = (index: 0 | 1) => {
  const task = tasks[index];
  if (task === undefined || (task.state !== 'waits' && task.state !== 'continues')) return;
  task.state = 'cancelled';
  Scheduler.unstable_cancelCallback(task.node);
};

/** The model starts in a browser with or without `scheduler.yield`. */
export const useYield = () => {
  if (tasks.length > 0 || hasYield) return;
  hasYield = true;
  addYield();
};

/** The browser runs a task. When none is ready, time passes until one is. @fair */
export const browser = () => {
  if (host.run() || host.tasks.length === 0) return;
  world.now = Math.min(...host.tasks.map(task => task.at));
};

/** @fair */
export const timer = () => {
  try {
    world.runTimer();
  } catch (error) {
    if (!tasks.includes(error as any)) throw error;
    reported++;
  }
};

export const resetsPriority = () => Scheduler.unstable_getCurrentPriorityLevel() === 3;

/** An error of a task reaches the browser as an uncaught one, and not as a rejection. */
export const reportsErrors = () =>
  host.unhandled === 0 && thrown === reported + world.timers.length;

/** @alwaysEventually */
export const finishes = () =>
  thrown === reported && tasks.every(task => task.state === 'done' || task.state === 'cancelled');
