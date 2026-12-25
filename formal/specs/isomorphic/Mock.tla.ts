// @mutant scheduler/src/forks/SchedulerMock.js :: if (!isHostCallbackScheduled && !isPerformingWork) { => if (false) {
// @mutant scheduler/src/forks/SchedulerMock.js :: currentTask.expirationTime > currentTime && => currentTask.expirationTime >= currentTime &&
// @mutant scheduler/src/forks/SchedulerMock.js :: yieldedValues.length >= expectedNumberOfYields) || => yieldedValues.length > expectedNumberOfYields) ||
// @mutant scheduler/src/forks/SchedulerMock.js :: currentTask.callback = continuationCallback; => currentTask.callback = null;
import {check} from '../../src/World.ts';
import * as Scheduler from '../../.source/client/packages/scheduler/src/forks/SchedulerMock.js';

type Kind = 'plain' | 'yields' | 'throws' | 'spawns' | 'paints';

/** One more can come from a task that spawns. */
const limit = 2;
const timeouts: Record<number, number> = {1: -1, 2: 250, 3: 5000};
const tasks: Array<{
  readonly start: number;
  readonly expiry: number;
  readonly priority: number;
  readonly node: any;
  kind: Kind;
  isLive: boolean;
}> = [];
let cancelsDelayed = false;
let advances = 0;
let ran: Array<number> = [];

const isReady = ({isLive, start}: (typeof tasks)[number]) =>
  isLive && start <= Scheduler.unstable_now();
const isExpired = (task: (typeof tasks)[number]) =>
  isReady(task) && task.expiry <= Scheduler.unstable_now();

const add = (priority: number, delay: number, kind: Kind) => {
  const start = Scheduler.unstable_now() + delay;
  const index = tasks.length;
  const node = Scheduler.unstable_scheduleCallback(
    priority as any,
    (isLate: boolean) => call(index, isLate),
    {
      delay,
    },
  );
  tasks.push({start, expiry: start + timeouts[priority], priority, node, kind, isLive: true});
};

const call = (index: number, isLate: boolean): any => {
  const task = tasks[index];
  check(isReady(task), 'A task runs before its time, twice or after it was cancelled');
  check(isLate === isExpired(task), 'A task hears whether it is late');
  check(Scheduler.unstable_getCurrentPriorityLevel() === task.priority, 'The priority');
  tasks.forEach((other, place) => {
    const isEarlier = other.expiry < task.expiry || (other.expiry === task.expiry && place < index);
    check(!isReady(other) || !isEarlier, 'A more urgent task waits');
  });
  ran.push(index);
  Scheduler.log(index);
  if (task.kind === 'yields') {
    task.kind = 'plain';
    return (isLateNow: boolean) => call(index, isLateNow);
  }
  task.isLive = false;
  if (task.kind === 'throws') throw task;
  if (task.kind === 'spawns') add(1, 0, 'plain');
  if (task.kind === 'paints') Scheduler.unstable_requestPaint();
};

/** Runs a flush, again after an error, and gives the tasks that ran. */
const flush = (run: () => void): Array<number> => {
  ran = [];
  try {
    run();
  } catch (error) {
    if (!tasks.includes(error as any)) throw error;
    return [...ran, ...flush(run)];
  } finally {
    Scheduler.unstable_clearLog();
  }
  return ran;
};
const runsAll = () => check(!tasks.some(isReady), 'A task is left');

export const schedule = (priority: 1 | 3, isDelayed: boolean, kind: Kind) => {
  if (tasks.length >= limit || (isDelayed && kind !== 'plain')) return;
  add(priority, isDelayed ? 10 : 0, kind);
};

export const cancel = (index: 0 | 1) => {
  if (index >= tasks.length || !tasks[index].isLive) return;
  tasks[index].isLive = false;
  if (tasks[index].start > Scheduler.unstable_now()) cancelsDelayed = true;
  Scheduler.unstable_cancelCallback(tasks[index].node);
};

export const advance = (time: 10 | 5000) => {
  if (advances === 1) return;
  advances++;
  Scheduler.unstable_advanceTime(time);
};

/** `waitForAll`. */
export const flushAll = () => {
  flush(Scheduler.unstable_flushAllWithoutAsserting);
  if (!cancelsDelayed) runsAll();
};

/** `waitFor`: runs until a task has logged. */
export const flushOne = () => {
  const count = tasks.filter(isReady).length;
  ran = [];
  try {
    Scheduler.unstable_flushNumberOfYields(1);
  } catch {}
  Scheduler.unstable_clearLog();
  const late = ran.slice(1).every(index => tasks[index].expiry <= Scheduler.unstable_now());
  check(
    ran.length === 1 || late || (count === 0 && ran.length === 0),
    'It runs one task and late ones',
  );
};

/** `unstable_waitForExpired`. */
export const flushExpired = () => {
  const ranNow = flush(Scheduler.unstable_flushExpired);
  check(
    ranNow.every(index => tasks[index].expiry <= Scheduler.unstable_now()),
    'A task that is not late runs',
  );
  if (!cancelsDelayed) check(!tasks.some(isExpired), 'A late task is left');
};

/** `waitForPaint`: stops after a task that asks for a paint, or one that isn't done. */
export const flushUntilPaint = () => {
  flush(Scheduler.unstable_flushUntilNextPaint as any);
};

/**
 * There is work as long as a task is ready. A delayed task can be forgotten
 * after another delayed one was cancelled:
 * repros/bugs/isomorphic-scheduler-mock-lost-timeout.ts.
 */
export const knowsItsWork = () =>
  cancelsDelayed || !tasks.some(isReady) || Scheduler.unstable_hasPendingWork();

export const givesPriorityBack = () => Scheduler.unstable_getCurrentPriorityLevel() === 3;
