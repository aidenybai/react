// @mutant react-reconciler/src/ReactFiberCommitWork.js :: const isHidden = newState !== null; => const isHidden = false;
import {
  atPriority,
  createRoot,
  flushSync,
  React,
  SYNC,
  world,
  type HostNode,
} from '../../src/tree.ts';

const limit = 2;
const total = 3;
world.yields = 1;
const {createElement} = React;
const increment = (count: number) => count + 1;

let updates = 0;
let urgent = 0;
let toggles = 0;
let urgentToggles = 0;
let layout = 0;
let passive = 0;
let refs = 0;
let updateInside: () => void = () => {};
let updateOutside: () => void = () => {};
let toggle: () => void = () => {};

const ref = () => {
  refs++;
  return () => {
    refs--;
  };
};
const Inside = React.memo(() => {
  const [count, update] = React.useReducer(increment, 0);
  updateInside = update;
  React.useLayoutEffect(() => {
    layout++;
    return () => {
      layout--;
    };
  }, []);
  React.useEffect(() => {
    passive++;
    return () => {
      passive--;
    };
  }, []);
  return createElement('inside', {value: count, ref});
});
const Outside = React.memo(() => {
  const [count, update] = React.useReducer(increment, 0);
  updateOutside = update;
  return createElement('outside', {value: count});
});
const App = () => {
  const [mode, update] = React.useReducer(increment, 0);
  toggle = update;
  return [
    createElement(Outside as any, {key: 'outside'}),
    createElement(
      React.Activity,
      {key: 'inside', mode: mode % 2 === 1 ? 'hidden' : 'visible'},
      createElement(Inside as any, null),
    ),
    createElement('mode', {key: 'mode', value: mode}),
  ];
};

const root = createRoot();
flushSync(() => root.render(createElement(App, null)));
world.settle();
const [outside, inside, mode] = root.container.children;

const send = (isUrgent: boolean, run: () => void) => {
  world.event(() => {
    if (isUrgent) atPriority(SYNC, run);
    else React.startTransition(run);
  });
};

export const update = (isUrgent: boolean) => {
  if (updates === limit || updates + toggles === total) return;
  updates++;
  if (isUrgent) urgent++;
  send(isUrgent, () => {
    updateOutside();
    updateInside();
  });
};

export const changeMode = (isUrgent: boolean) => {
  if (toggles === limit || updates + toggles === total) return;
  toggles++;
  if (isUrgent) urgentToggles++;
  send(isUrgent, () => toggle());
};

/** @fair */
export const run = () => {
  world.runTask();
};

/** Interrupts a render after its first components. */
export const runUntilPaint = () => {
  world.runTask(0, 7);
};

export const keepsTheNodes = () => {
  const nodes: ReadonlyArray<HostNode> = root.container.children;
  return nodes.length === 3 && nodes[0] === outside && nodes[1] === inside && nodes[2] === mode;
};

/** No effect runs twice, or is cleaned up twice. The ref goes with the layout effect. */
export const effectsAreBalanced = () =>
  (layout === 0 || layout === 1) && (passive === 0 || passive === 1) && refs === layout;

export const hidesTheNode = () => inside.hidden === (mode.value % 2 === 1);

/** @refines ./Activity.tla */
export const refinesActivity = () => ({
  updates,
  urgent,
  outside: outside.value,
  inside: inside.value,
  toggles,
  urgentToggles,
  toggled: mode.value,
  layout: layout === 1,
  passive: passive === 1,
});
