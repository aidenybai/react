// @mutant react-reconciler/src/ReactFiberCommitWork.js :: onCommitUnmount(deletedFiber); => void 0;
// @mutant react-reconciler/src/ReactFiberDevToolsHook.js :: (root.current.flags & DidCapture) === DidCapture; => false;
// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: const forceSync = !disableSchedulerTimeoutInWorkLoop && didTimeout; => const forceSync = false; if (!forceSync) return performWorkOnRootViaSchedulerTask.bind(null, root);
// @mutant react-reconciler/src/ReactFiberWorkLoop.js :: scheduleCallback(NormalSchedulerPriority, () => void (NormalSchedulerPriority, ()
import {createRoot, flushSync, Host, React, Reconciler, world} from '../../src/commit-dev.ts';

/**
 * What React tells the DevTools: each scheduled update, commit, end of the passive effects and
 * unmounted fiber, once. A hook that throws changes nothing for the app.
 */
type Change = 'child' | 'element' | 'error';

const limit = 5;
let updates = 0;
let isThrowing = false;
let calls: Array<string> = [];
let commits = 0;
let hasFailed = false;
let state = {child: true, element: true};

const report = (call: string) => {
  calls = [...calls, call];
  if (isThrowing) throw new Error('The hook failed');
};
const getName = ({type}: any) => (typeof type === 'function' ? type.name : type ?? 'other');
let strictDepth = 0;
Object.assign(globalThis, {
  __REACT_DEVTOOLS_GLOBAL_HOOK__: {
    supportsFiber: true,
    checkDCE() {},
    inject: () => 7,
    onScheduleFiberRoot: (id: number, fiberRoot: unknown) =>
      report(`schedule ${id} ${fiberRoot === root.fiberRoot}`),
    onCommitFiberRoot: (id: number, fiberRoot: unknown, _priority: unknown, didError: boolean) =>
      report(`commit ${id} ${fiberRoot === root.fiberRoot} ${didError}`),
    onPostCommitFiberRoot: (id: number, fiberRoot: unknown) =>
      report(`passive ${id} ${fiberRoot === root.fiberRoot}`),
    onCommitFiberUnmount: (id: number, fiber: unknown) => report(`unmount ${id} ${getName(fiber)}`),
    setStrictMode: (_id: number, isStrict: boolean) => {
      strictDepth += isStrict ? 1 : -1;
    },
  },
});
console.error = () => {};
Reconciler.injectIntoDevTools();

let hasError = false;
const Child = () => {
  React.useEffect(() => {});
  return React.createElement('b');
};
const App = () => {
  React.useEffect(() => {});
  if (hasError) throw new Error('A render failed');
  return [
    state.child ? React.createElement(Child, {key: 'child'}) : null,
    state.element ? React.createElement('i', {key: 'element'}) : null,
  ];
};
Host.host.afterCommit = () => {
  commits++;
};
const root = createRoot(true);
const render = () => root.render(React.createElement(App));
flushSync(render);
world.settle();

let wanted: Array<string> = [];

export const update = (change: Change, throws: boolean) => {
  if (updates === limit || !world.idle || hasFailed) return;
  updates++;
  isThrowing = throws;
  calls = [];
  commits = 0;
  wanted = [];
  if (change === 'error') {
    hasError = true;
    hasFailed = true;
    const gone = ['App', ...(state.child ? ['Child', 'b'] : []), ...(state.element ? ['i'] : [])];
    wanted = gone.map(name => `unmount 7 ${name}`);
  } else {
    if (state[change])
      wanted = change === 'child' ? ['unmount 7 Child', 'unmount 7 b'] : ['unmount 7 i'];
    state = {...state, [change]: !state[change]};
  }
  world.event(() => React.startTransition(render));
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const tellsTheHook = () => {
  if (!world.idle || updates === 0) return true;
  const count = (call: string) => calls.filter(other => other.startsWith(call)).length;
  return (
    count('schedule 7 true') === 1 &&
    count(`commit 7 true ${hasFailed}`) === commits &&
    count('commit') === commits &&
    count('passive 7 true') === (hasFailed ? count('passive') : 1) &&
    calls
      .filter(call => call.startsWith('unmount'))
      .sort()
      .join() === [...wanted].sort().join()
  );
};

export const keepsTheApp = () =>
  !world.idle ||
  root.container.children.map(node => node.type).join() ===
    (hasFailed ? '' : [...(state.child ? ['b'] : []), ...(state.element ? ['i'] : [])].join());

export const leavesStrictMode = () => strictDepth === 0;

/**
 * The work ends, and what the app asked for last stays.
 * @eventuallyAlways
 */
export const finishes = () => world.idle && tellsTheHook() && keepsTheApp();
