// @mutant scheduler/src/forks/Scheduler.js :: if (currentTask.expirationTime > currentTime && shouldYieldToHost()) { => if (shouldYieldToHost()) {
// @mutant scheduler/src/SchedulerMinHeap.js :: return diff !== 0 ? diff : a.id - b.id; => return diff;
// @mutant scheduler/src/forks/Scheduler.js :: const didUserCallbackTimeout = currentTask.expirationTime <= currentTime; => const didUserCallbackTimeout = false;
import {world} from '../../src/World.ts';
import * as Scheduler from '../../.source/client/packages/scheduler/src/forks/Scheduler.js';
import {Tasks, type Priority} from './SchedulerTasks.ts';

world.requestPaint = Scheduler.unstable_requestPaint;
world.yields = 1;

const limit = 3;
const tasks = new Tasks(Scheduler);
let cancels = 0;

export const schedule = (priority: 1 | 3, delay: 0 | 10) => {
  if (tasks.tasks.length < limit) tasks.add(priority as Priority, delay, 'plain');
};

export const cancel = (index: 0 | 1 | 2) => {
  if (cancels === 1 || !tasks.isLive(index)) return;
  cancels++;
  tasks.cancel(index);
};

/** @fair */
export const message = () => {
  world.runTask();
};

export const messageThatYields = (reads: 2) => {
  world.runTask(0, reads);
};

/** @fair */
export const alarm = () => {
  world.runTimer();
};

export const hasOneMessage = () => world.tasks.length <= 1;

export const givesPriority = () => !tasks.hasWrongPriority;

/** @alwaysEventually */
export const runsEveryTask = () => tasks.isDone;

/** @refines ./Scheduler.tla */
export const refinesScheduler = () => ({
  s: tasks.state(
    world.tasks.length > 0,
    world.timers.map(timer => timer.at),
  ),
});
