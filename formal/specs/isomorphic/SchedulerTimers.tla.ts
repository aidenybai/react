// @mutant scheduler/src/forks/Scheduler.js :: if (peek(taskQueue) === null && newTask === peek(timerQueue)) { => if (peek(taskQueue) === null && timerQueue.length === 1) {
// @mutant scheduler/src/forks/Scheduler.js :: } else if (timer.startTime <= currentTime) { => } else if (timer.startTime <= currentTime + 10) {
// @mutant scheduler/src/forks/Scheduler.js :: if (timer.callback === null) { => if (false) {
import {world} from '../../src/World.ts';
import * as Scheduler from '../../.source/client/packages/scheduler/src/forks/Scheduler.js';
import {Tasks} from './SchedulerTasks.ts';

world.requestPaint = Scheduler.unstable_requestPaint;

const limit = 3;
let advances = 0;
const tasks = new Tasks(Scheduler);
let cancels = 0;

export const schedule = (delay: 10 | 20) => {
  if (tasks.tasks.length < limit) tasks.add(3, delay, 'plain');
};

export const cancel = (index: 0 | 1 | 2) => {
  if (cancels === 1 || !tasks.isLive(index)) return;
  cancels++;
  tasks.cancel(index);
};

/** The thread is busy, so timers are late. */
export const advance = () => {
  if (advances === 1) return;
  advances++;
  world.advance(20);
};

/** @fair */
export const message = () => {
  world.runTask();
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
