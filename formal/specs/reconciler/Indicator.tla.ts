// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: root.pendingIndicator = retainIsomorphicIndicator(); => root.pendingIndicator = noop;
// @mutant react-reconciler/src/ReactFiberAsyncAction.js :: if (pendingEntangledRoots === 0) { => if (true) {
/**
 * `onDefaultTransitionIndicator` of an experimental root: a loading state for
 * transitions and async actions that show none themselves. "If this event
 * already scheduled a synchronous update, that is the loading state."
 */
import {
  dispatch,
  flushSync,
  host,
  React,
  Reconciler,
  world,
} from '../../src/reconciler-experimental.ts';

const limit = 2;
let starts = 0;
/** Updates so far, whether an action runs, and whether something has no loading state of its own. */
let asked = 0;
let isActing = false;
let isSilent = false;
/** The last update that came from an action. */
let actionUpdate = 0;
let answer: () => void = () => {};
/** The indicators that go on. */
let active = 0;

let set: (count: number) => void = () => {};
let setBusy: (busy: number) => void = () => {};
const App = () => {
  const [count, setCount] = React.useState(0);
  const [busy, setBusyState] = React.useState(0);
  set = setCount;
  setBusy = setBusyState;
  return [
    React.createElement('i', {key: 'a', value: count}),
    React.createElement('b', {key: 'b', value: busy}),
  ];
};
const container = host.createHostContainer() as any;
const fail = (error: unknown) => {
  throw error;
};
const root: any = Reconciler.createContainer(
  container,
  1,
  null,
  false,
  null,
  '',
  fail as any,
  fail as any,
  fail as any,
  () => {
    active++;
    return () => {
      active--;
    };
  },
  null,
);
flushSync(() => Reconciler.updateContainer(React.createElement(App, null), root, null, null));
const shown = () => container.children[0].value as number;

const send = () => {
  const count = ++asked;
  React.startTransition(() => set(count));
};

/**
 * An action has its update at the end, so only the indicator can tell that it runs. The next
 * action waits until the page shows that update:
 * repros/bugs/reconciler-indicator-stops-early.ts.
 */
export const start = (what: 'update' | 'action', loadingState: 'none' | 'own') => {
  if (starts === limit || (what === 'action' && (isActing || shown() < actionUpdate))) return;
  starts++;
  isSilent = loadingState === 'none' || (isSilent && !isActing);
  dispatch('discrete', () => {
    if (loadingState === 'own') setBusy(starts);
    if (what === 'update') {
      send();
    } else {
      isActing = true;
      React.startTransition(async () => {
        await new Promise<void>(resolve => {
          answer = resolve;
        });
        isActing = false;
        isSilent = true;
        send();
        actionUpdate = asked;
      });
    }
  });
};

/** @fair */
export const respond = () => {
  if (isActing) world.event(() => answer());
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 5) => {
  world.runTask(0, reads);
};

const isWorking = () => isActing || shown() < asked;

/** An action may start another indicator than the root has, but none goes on without a transition. */
export const stopsWithTheWork = () => active <= (isActing ? 2 : 1) && (active === 0 || isWorking());

export const showsWhatIsSilent = () => active > 0 || !isSilent || !isWorking();

/** @alwaysEventually */
export const finishes = () => world.idle && active === 0 && shown() === asked && !isActing;

/** @refines ./Indicator.tla */
export const refinesIndicator = () => ({
  asked,
  shown: shown(),
  acting: isActing,
  silent: isSilent && isWorking(),
  on: active > 0,
});
