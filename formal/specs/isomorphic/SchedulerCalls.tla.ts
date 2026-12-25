// @mutant scheduler/src/forks/Scheduler.js :: let hasMoreWork = true; => let hasMoreWork = false;
// @mutant scheduler/src/forks/Scheduler.js :: currentTask.callback = continuationCallback; => currentTask.callback = null;
// @mutant scheduler/src/forks/Scheduler.js :: if (currentTask === peek(taskQueue)) { => if (true) {
import {world} from '../../src/World.ts';
import * as Scheduler from '../../.source/client/packages/scheduler/src/forks/Scheduler.js';
import {Tasks, type Kind, type Priority} from './SchedulerTasks.ts';

world.requestPaint = Scheduler.unstable_requestPaint;
world.yields = 1;

const limit = 2;
const tasks = new Tasks(Scheduler);
/** Not used by the model: without a variable `@fair` is lost, see repros/gaps/isomorphic-fair-tag.tla.ts. */
let scheduled = 0;

export const schedule = (priority: 1 | 3, kind: Kind) => {
  if (tasks.tasks.length < limit) tasks.add(priority as Priority, 0, kind);
};

/** @fair */
export const message = () => {
  try {
    world.runTask();
  } catch {
    // The browser reports what a callback throws.
  }
};

export const messageThatYields = (reads: 1 | 2) => {
  try {
    world.runTask(0, reads);
  } catch {
    // As above.
  }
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
