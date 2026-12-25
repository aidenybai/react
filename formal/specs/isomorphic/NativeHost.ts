/** The scheduler that React Native puts on the global. Each function gives its name and arguments. */
export const forwarded: Array<[string, Array<unknown>]> = [];

const native: any = {
  unstable_ImmediatePriority: 'immediate',
  unstable_UserBlockingPriority: 'user-blocking',
  unstable_NormalPriority: 'normal',
  unstable_LowPriority: 'low',
  unstable_IdlePriority: 'idle',
};
for (const name of [
  'unstable_scheduleCallback',
  'unstable_cancelCallback',
  'unstable_getCurrentPriorityLevel',
  'unstable_shouldYield',
  'unstable_requestPaint',
  'unstable_now',
]) {
  native[name] = (...args: Array<unknown>) => {
    forwarded.push([name, args]);
    return name;
  };
}
(globalThis as any).nativeRuntimeScheduler = native;
