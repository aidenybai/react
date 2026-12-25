// @mutant react-devtools-shared/src/devtools/views/Components/InspectedElementContext.js :: state.path, => null,
// @mutant react-devtools-shared/src/inspectedElementCache.js :: if (responseType === 'full-data') { => if (false) {
import {
  answer as answerRequest,
  backend,
  canPoll,
  change as changeProps,
  type Component,
  expand,
  inspector,
  isClosed,
  poll as pollAgain,
  requests,
  select as selectComponent,
  versions,
} from '../../src/devtools-inspector.ts';

/** React numbers its tasks, so without a bound the states never end. */
const limit = 4;
let steps = 0;
const canStep = () => steps < limit && ++steps > 0;

let isOpen = false;
/** The number in the last answer about each component. */
const answered: Record<Component, number | null> = {2: null, 3: null};

export const select = async (id: Component) => {
  // The two components are alike, so the first one is always the same.
  if (id === inspector.selected || (id === 3 && inspector.selected === null) || !canStep()) return;
  isOpen = false;
  await selectComponent(id);
};
/**
 * Not while DevTools waits for an answer: the backend reads the props when it answers, so a change
 * before the question is the same. That leaves out a part on its way too: see
 * repros/undecided/devtools-expand-while-polling.ts. A component that nobody has asked about yet is
 * as good as new.
 */
export const change = (id: Component) => {
  if (requests.length > 0 || answered[id] === null || versions[id] > 0 || !canStep()) return;
  changeProps(id);
};
/**
 * Not while an answer with new data is on its way, for the same reason. And not while the
 * backend still gets a question about another component: it forgets what is open when it goes on
 * to another one, also what this question is about.
 */
export const open = async () => {
  if (isOpen || !isClosed() || backend.isStale || backend.recent !== inspector.selected) return;
  if (requests.some(({id}) => id !== inspector.selected) || !canStep()) return;
  isOpen = true;
  await expand();
};
export const answer = async () => {
  const id = await answerRequest();
  if (id !== null) answered[id] = versions[id];
};
/** With nothing new the answer is "no change", as it is for the second question about a component. */
export const poll = async () => {
  if (requests.length === 0 && backend.isStale && canPoll() && canStep()) await pollAgain();
};

/** With every answer there, the panel shows the last one about the component. */
export const showsAnswer = () => {
  const {selected, shown} = inspector;
  return (
    requests.length > 0 || selected === null || shown.split(' ')[0] === String(answered[selected])
  );
};
/** What the user has expanded stays open. */
export const showsPart = () => requests.length > 0 || !isOpen || !isClosed();
export const neverThrows = () => inspector.errors.length === 0;
