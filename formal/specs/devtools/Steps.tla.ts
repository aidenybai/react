// @mutant react-devtools-shared/src/devtools/views/SuspenseTab/SuspenseTreeContext.js :: nextTimelineIndex === -1 || state.autoSelect => nextTimelineIndex === -1
// @mutant react-devtools-shared/src/devtools/views/SuspenseTab/SuspenseTreeContext.js :: const nextPlaying = nextTimelineIndex < state.timeline.length - 1; => const nextPlaying = true;
// @mutant react-devtools-shared/src/devtools/views/SuspenseTab/SuspenseTreeContext.js :: timelineIndexForSuspenseID - 1 => timelineIndexForSuspenseID
import {check} from '../../src/World.ts';
import {createRoot, React, world} from '../../src/devtools-react.ts';
import {addRoot, createStore, mount as send, sendOperations} from '../../src/devtools-store.ts';
import {StoreContext} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/context.js';
import {
  SuspenseTreeContextController,
  SuspenseTreeDispatcherContext,
  SuspenseTreeStateContext,
} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/SuspenseTab/SuspenseTreeContext.js';

const PAGE = 1;
type Boundary = 2 | 3 | 4;
type Step = 1 | Boundary;

const store = createStore();
addRoot(store, PAGE);
sendOperations(store, PAGE, [], [8, PAGE, 0, 0, 0, -1]);

let state: any;
let dispatch: (action: {type: string; payload?: unknown}) => void;
const Reader = () => {
  state = React.useContext(SuspenseTreeStateContext as any);
  dispatch = React.useContext(SuspenseTreeDispatcherContext as any) as any;
  return null;
};
const h = React.createElement as any;
const root = createRoot();
root.render(
  h(
    (StoreContext as any).Provider,
    {value: store},
    h(SuspenseTreeContextController, null, h(Reader)),
  ),
);
world.settle();

/** React numbers its tasks, so without a bound the states never end. */
const limit = 4;
let count = 0;
const canStep = () => count < limit && ++count > 0;
let used = PAGE;

/** Each boundary waits for something of its own, and has a size. */
export const mount = () => {
  if (used === 4 || !canStep()) return;
  used++;
  send(store, PAGE, PAGE, {id: used, name: 'Suspense'});
  sendOperations(
    store,
    PAGE,
    [],
    [8, used, PAGE, 0, 0, 1, 0, 0, 10_000, 10_000, 12, 1, used, 1, 0, 0, 0],
  );
  world.settle();
};

export const unmount = (id: Boundary) => {
  if (!store.containsElement(id) || !canStep()) return;
  sendOperations(store, PAGE, [], [9, 1, id, 2, 1, id]);
  world.settle();
};

const run = (type: string, payload?: unknown) => {
  if (!canStep()) return;
  dispatch({type, payload});
  world.settle();
};
const isLast = () => state.timelineIndex === state.timeline.length - 1;

/** The buttons, with the conditions that disable them. */
export const goBack = () => {
  if (state.timelineIndex > 0) run('SUSPENSE_SKIP_TIMELINE_INDEX', false);
};
export const goOn = () => {
  if (!isLast()) run('SUSPENSE_SKIP_TIMELINE_INDEX', true);
};
export const play = () => {
  if (state.timeline.length > 1 || state.playing) run('SUSPENSE_PLAY_PAUSE', 'toggle');
};
export const goTo = (index: 0 | 1 | 2 | 3) => {
  if (index < state.timeline.length) run('SUSPENSE_SET_TIMELINE_INDEX', index);
};
/** A double click hides a boundary that the step shows, and shows one that it hides. */
export const toggle = (id: Step) => {
  if (!store.containsElement(id)) return;
  const shows = () => state.selectedSuspenseID >= id;
  const isShown = shows();
  const before = count;
  run('TOGGLE_TIMELINE_FOR_ID', id);
  check(count === before || id === PAGE || shows() !== isShown, `${id} stays as it was`);
};
export const tick = () => {
  if (state.playing) run('SUSPENSE_PLAY_TICK');
};

/**
 * The breadcrumbs lead to the selected step. The filter of the timeline is left
 * out: see repros/bugs/devtools-suspense-filter-jumps.ts.
 */
export const showsSelection = () => {
  const {timeline, timelineIndex, selectedSuspenseID, lineage} = state;
  const path = selectedSuspenseID === PAGE ? '' : String(selectedSuspenseID);
  return timeline[timelineIndex].id === selectedSuspenseID && lineage.join() === path;
};

export const neverThrows = () => root.errors.length === 0;

/** @refines ./Steps.tla */
export const refinesSteps = () => ({
  steps: new Set(state.timeline.map((step: any) => step.id)),
  used,
  selected: state.selectedSuspenseID,
  isPlaying: state.playing,
  follows: state.autoSelect,
});
