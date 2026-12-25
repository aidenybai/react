// @mutant react-devtools-shared/src/devtools/views/Components/InspectedElementContext.js :: if (parseHookNames || alreadyLoadedHookNames) { => if (true) {
// @mutant react-devtools-shared/src/devtools/views/Components/InspectedElementContext.js :: setParseHookNames(parseHookNamesByDefault || alreadyLoadedHookNames); => void 0;
// @mutant react-devtools-shared/src/devtools/views/Components/InspectedElementContext.js :: clearHookNamesCache(); => void 0;
import {
  announceRefresh,
  answer as answerRequest,
  type Component,
  getHookNames,
  inspector,
  names,
  reopen as reopenTab,
  requests,
  select as selectComponent,
  settle,
  toggleHookNames,
} from '../../src/devtools-inspector.ts';

/** React numbers its tasks, so without a bound the states never end. */
const limit = 4;
let steps = 0;
const canStep = () => steps < limit && ++steps > 0;

/** The code of the page, which says what the Hooks are called. */
let version = 0;
/** The components that DevTools is finding names for. */
let searches: ReadonlyArray<{readonly id: Component; readonly resolve: (names: unknown) => void}> =
  [];
let purges = 0;
/** The components that the user wants names for, until another one is selected. */
let wanted: Component | null = null;
/** Whether the user ever asked for names of a component. */
const hasAsked: Record<Component, boolean> = {2: false, 3: false};
let isWanted = true;
const found: Record<Component, number | null> = {2: null, 3: null};

names.getHooks = id => ({data: [{component: id}], cleaned: [], unserializable: []});
names.loader = () =>
  Promise.resolve({
    parseHookNames: ([{component}]: any) => ({
      then: (resolve: (names: unknown) => void) => {
        isWanted &&= hasAsked[component as Component];
        searches = [...searches, {id: component, resolve}];
      },
    }),
    purgeCachedMetadata: () => {
      purges++;
    },
  });

export const select = async (id: Component) => {
  // The two components are alike, so the first one is always the same.
  if (id === inspector.selected || (id === 3 && inspector.selected === null) || !canStep()) return;
  wanted = null;
  await selectComponent(id);
};
/** tla-ts leaves out an async step that writes only what other modules own: see repros/gaps/devtools-async-step.tla.ts. */
let isRunning = false;
export const answer = async () => {
  if (requests.length === 0) return;
  isRunning = true;
  await answerRequest();
  isRunning = false;
};
/** The button is there as long as the Hooks have no names. */
export const askForNames = async () => {
  const {selected} = inspector;
  if (selected === null || requests.length > 0 || wanted !== null || found[selected] !== null)
    return;
  if (!canStep()) return;
  wanted = selected;
  hasAsked[selected] = true;
  await toggleHookNames();
};
export const findNames = async () => {
  const [search, ...rest] = searches;
  if (search === undefined) return;
  searches = rest;
  found[search.id] = version;
  search.resolve(new Map([['name', `${search.id} ${version}`]]));
  await settle();
};

/** Whether the panel hears about new code: only one that had names when it opened, once it shows something. */
let isListening = false;
export const reopen = async () => {
  const {selected} = inspector;
  if (selected === null || found[selected] === null || isListening || !canStep()) return;
  await reopenTab();
  isListening = true;
};
/**
 * An edit of the page changes the names. A panel that opened without names doesn't hear about it,
 * which is left out: see repros/bugs/devtools-refresh-hook-names.ts.
 */
export const edit = async () => {
  if (!isListening || requests.length > 0 || searches.length > 0 || version === 1 || !canStep())
    return;
  version = 1;
  found[2] = null;
  found[3] = null;
  wanted = inspector.selected;
  await announceRefresh();
};

/**
 * The panel has the names of its component, in the code that runs. Names that arrive after the user
 * went to another component and back show with the next answer of the page.
 */
export const showsNames = () => {
  const {selected} = inspector;
  if (selected === null || requests.length > 0 || searches.some(({id}) => id === selected))
    return true;
  const shown = getHookNames()?.get('name') ?? null;
  if (shown === null && wanted === null) return true;
  return shown === (found[selected] === null ? null : `${selected} ${version}`);
};
/** Finding names takes long, so DevTools does it only for a component that the user wants names for. */
export const searchesOnce = () =>
  isWanted &&
  searches.length === new Set(searches.map(({id}) => id)).size &&
  (wanted === null ||
    requests.length > 0 ||
    found[wanted] !== null ||
    searches.some(({id}) => id === wanted));
export const forgetsCode = () => purges === version;
export const neverThrows = () => inspector.errors.length === 0;
