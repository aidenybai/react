/**
 * `scheduler/unstable_mock` never runs a delayed task when a cancelled task was due before it.
 *
 * Promised: `unstable_advanceTime` stands for the timers of a browser, so a delayed task becomes
 * ready when its delay is over, as SchedulerMock-test ("cancels a delayed task") and the real
 * scheduler have it.
 *
 * What happens: the timeout fires for the cancelled task, and `handleTimeout` asks for a new one for
 * the next task. Then `unstable_advanceTime` sets `scheduledTimeout = null`, which drops the new one.
 * Nothing wakes the scheduler again until something else is scheduled.
 */
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const Scheduler = require('scheduler/unstable_mock');

const ran: Array<string> = [];
const schedule = (name: string, delay: number) =>
  Scheduler.unstable_scheduleCallback(
    Scheduler.unstable_NormalPriority,
    () => {
      ran.push(name);
    },
    {delay},
  );

const first = schedule('first', 100);
schedule('second', 200);
Scheduler.unstable_cancelCallback(first);
Scheduler.unstable_advanceTime(100);
Scheduler.unstable_flushAllWithoutAsserting();
Scheduler.unstable_advanceTime(100);
Scheduler.unstable_flushAllWithoutAsserting();
Scheduler.unstable_advanceTime(100000);
Scheduler.unstable_flushAllWithoutAsserting();

if (ran.join() === 'second') {
  console.log('fixed: the second task ran');
} else {
  console.log(`bug: expected the second task to run, ran [${ran.join()}]`);
  process.exitCode = 1;
}
