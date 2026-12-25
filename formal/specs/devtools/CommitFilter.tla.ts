// @mutant react-devtools-shared/src/devtools/views/Profiler/useCommitFilteringAndNavigation.js :: commitDatum.duration >= minDuration => commitDatum.duration > minDuration
// @mutant react-devtools-shared/src/devtools/views/Profiler/useCommitFilteringAndNavigation.js :: closestBefore !== null ? closestBefore : newFilteredIndices[0], => newFilteredIndices[0],
// @mutant react-devtools-shared/src/devtools/views/Profiler/useCommitFilteringAndNavigation.js :: if (prevCommitIndex < 0) { => if (false) {
import {createRoot, flushSync, React, world} from '../../src/devtools-react.ts';
import {installEvents} from '../../src/devtools-events.ts';
import {useCommitFilteringAndNavigation} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/Profiler/useCommitFilteringAndNavigation.js';

type Limit = 0 | 1 | 2;
type Commit = 0 | 1 | 2;

const NONE = 99;

/** The settings of DevTools tell their readers about a change with an event. */
installEvents();

/** React numbers its tasks, so without a bound the states never end. */
const limitOfSteps = 3;
let steps = 0;
const canStep = () => steps < limitOfSteps && ++steps > 0;

/** The commits of one root. Another root is left out: https://github.com/react/react/pull/37101 is open. */
const durations = [1, 2, 0];
const commits = durations.map(duration => ({duration}));
const root = createRoot();
let state: any;
const Profiler = () => {
  state = (useCommitFilteringAndNavigation as any)(commits);
  return null;
};
flushSync(() => root.render(React.createElement(Profiler)));
world.settle();

const run = (change: () => void) => {
  flushSync(change);
  world.settle();
};

export const switchFilter = (isOn: boolean) => {
  if (canStep()) run(() => state.setIsCommitFilterEnabled(isOn));
};
export const setLimit = (limit: Limit) => {
  if (canStep()) run(() => state.setMinCommitDuration(limit));
};
export const select = (commit: Commit) => {
  if (state.filteredCommitIndices.includes(commit) && canStep())
    run(() => state.selectCommitIndex(commit));
};
export const goToNext = () => {
  if (canStep()) run(() => state.selectNextCommitIndex());
};
export const goToPrevious = () => {
  if (canStep()) run(() => state.selectPrevCommitIndex());
};

/** The place that the Profiler shows as "2 / 3" belongs to the selected commit. */
export const countsPlaces = () => {
  const {selectedCommitIndex, selectedFilteredCommitIndex, filteredCommitIndices} = state;
  return selectedCommitIndex === null
    ? selectedFilteredCommitIndex === null
    : filteredCommitIndices[selectedFilteredCommitIndex] === selectedCommitIndex;
};

export const neverThrows = () => root.errors.length === 0;

/** @refines ./CommitFilter.tla */
export const refinesCommitFilter = () => ({
  durations: new Map(durations.map((duration, commit) => [commit, duration])),
  isOn: state.isCommitFilterEnabled,
  limit: state.minCommitDuration,
  selected: state.selectedCommitIndex ?? NONE,
});
