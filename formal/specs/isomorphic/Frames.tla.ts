// @mutant scheduler/src/forks/Scheduler.js :: if (timeElapsed < frameInterval) { => if (timeElapsed <= frameInterval) {
// @mutant scheduler/src/forks/Scheduler.js :: frameInterval = Math.floor(1000 / fps); => frameInterval = 1000 * fps;
// @mutant scheduler/src/forks/Scheduler.js :: currentPriorityLevel = parentPriorityLevel; => ;
import './ConsoleHost.ts';
import {check, world} from '../../src/World.ts';
import * as Scheduler from '../../.source/client/packages/scheduler/src/forks/Scheduler.js';
import * as Mock from '../../.source/client/packages/scheduler/src/forks/SchedulerMock.js';
import * as Fallback from '../../.source/client/packages/scheduler/src/forks/SchedulerNative.js';

type Priority = 1 | 2 | 3 | 4 | 5;
type Step = 'run 1' | 'run 4' | 'next' | 'wrapped' | 'throws' | 'nothing';

let isDone = false;
const schedulers: any = {real: Scheduler, mock: Mock};

/** Runs a task, and gives what `run` returns in it. */
const inTask = <A>(run: () => A): A => {
  let result: any;
  (Scheduler as any).unstable_scheduleCallback(3, () => {
    result = run();
  });
  world.settle();
  return result;
};

/** A task may block the thread for 5 ms, or for a frame of the rate that is set. */
export const yieldsAfterAFrame = (
  rate: 0 | 1 | 30 | 60 | 125 | 126 | -1,
  time: 0 | 4 | 5 | 7 | 8 | 16 | 33 | 1000,
  asksForPaint: boolean,
) => {
  // The scheduler counts its tasks, so one call is enough for each state.
  if (isDone) return;
  isDone = true;
  let messages = 0;
  console.error = () => void messages++;
  Scheduler.unstable_forceFrameRate(rate);
  const isYielding = inTask(() => {
    const before = Scheduler.unstable_shouldYield();
    world.advance(time);
    if (asksForPaint) Scheduler.unstable_requestPaint();
    return !before && Scheduler.unstable_shouldYield();
  });
  const isInvalid = rate === 126 || rate === -1;
  const frame = rate === 0 || isInvalid ? 5 : Math.floor(1000 / rate);
  Scheduler.unstable_forceFrameRate(0);
  check(isYielding === (asksForPaint || time >= frame), `A frame of ${frame} ms`);
  check(messages === (isInvalid ? 1 : 0), 'The message');
  check(!inTask(Scheduler.unstable_shouldYield), 'A paint lets the next task run');
};

/** Priorities nest, and come back after an error too. */
export const nestsPriorities = (kind: 'real' | 'mock', first: Step, second: Step, third: Step) => {
  const scheduler = schedulers[kind];
  const get = scheduler.unstable_getCurrentPriorityLevel;
  const error = {};
  const wrapped = scheduler.unstable_runWithPriority(2, () =>
    scheduler.unstable_wrapCallback((run: () => void) => run()),
  );
  const play = (steps: ReadonlyArray<Step>, priority: Priority) => {
    check(get() === priority, 'The priority in a scope');
    if (steps.length === 0) return;
    const [step, ...rest] = steps;
    if (step === 'throws') throw error;
    if (step === 'run 1') scheduler.unstable_runWithPriority(1, () => play(rest, 1));
    else if (step === 'run 4') scheduler.unstable_runWithPriority(4, () => play(rest, 4));
    else if (step === 'wrapped') wrapped(() => play(rest, 2));
    else if (step === 'next') {
      const lower = priority > 3 ? priority : 3;
      scheduler.unstable_next(() => play(rest, lower));
    }
    check(get() === priority, 'The priority after a scope');
  };
  try {
    play([first, second, third], 3);
  } catch (thrown) {
    if (thrown !== error) throw thrown;
  }
  check(get() === 3, 'The priority at the end');
};

/** On React Native this module is the scheduler too, when the host has none. */
export const isTheFallback = (
  name:
    | 'unstable_scheduleCallback'
    | 'unstable_cancelCallback'
    | 'unstable_getCurrentPriorityLevel'
    | 'unstable_shouldYield'
    | 'unstable_requestPaint'
    | 'unstable_now'
    | 'unstable_ImmediatePriority'
    | 'unstable_UserBlockingPriority'
    | 'unstable_NormalPriority'
    | 'unstable_LowPriority'
    | 'unstable_IdlePriority',
) => {
  check((Fallback as any)[name] === (Scheduler as any)[name], name);
};
