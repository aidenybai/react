// @mutant scheduler/src/forks/SchedulerNative.js :: ? nativeRuntimeScheduler.unstable_requestPaint => ? nativeRuntimeScheduler.unstable_now
import {check} from '../../src/World.ts';
import {forwarded} from './NativeHost.ts';
import * as Native from '../../.source/client/packages/scheduler/src/forks/SchedulerNative.js';

/** On React Native the scheduler of the host does the work, if there is one. */
export const forwardsToNative = (
  name:
    | 'unstable_scheduleCallback'
    | 'unstable_cancelCallback'
    | 'unstable_getCurrentPriorityLevel'
    | 'unstable_shouldYield'
    | 'unstable_requestPaint'
    | 'unstable_now',
) => {
  forwarded.length = 0;
  check((Native as any)[name](1, 2) === name, 'The result');
  check(forwarded.length === 1 && forwarded[0][1].join() === '1,2', 'The arguments');
};

export const hasNativePriorities = (
  name: 'Immediate' | 'UserBlocking' | 'Normal' | 'Low' | 'Idle',
) => {
  const priority = `unstable_${name}Priority`;
  check(typeof (Native as any)[priority] === 'string', 'The priority of the host');
};

export const leavesOutTheRest = (
  name: 'unstable_next' | 'unstable_runWithPriority' | 'unstable_wrapCallback',
) => {
  let message = '';
  try {
    (Native as any)[name](() => check(false, 'It runs'));
  } catch (error: any) {
    message = error.message;
  }
  check(message === 'Not implemented.', message);
};
