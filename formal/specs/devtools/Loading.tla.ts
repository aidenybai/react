// @mutant react-devtools-shared/src/hookNamesCache.js :: didTimeout = true; => void 0;
// @mutant react-devtools-shared/src/dynamicImportCache.js :: didTimeout = true; => void 0;
// @mutant react-devtools-shared/src/hookNamesCache.js :: map.set(element, record); => void 0;
import {createRoot, flushSync, React, world} from '../../src/devtools-react.ts';
import '../../src/devtools-globals.ts';
import {loadModule} from '../../.source/devtools/packages/react-devtools-shared/src/dynamicImportCache.js';
import {loadHookNames} from '../../.source/devtools/packages/react-devtools-shared/src/hookNamesCache.js';

type Load = 'names' | 'module';
type Status = 'idle' | 'pending' | 'found' | 'failed';

const answers: Partial<
  Record<Load, {found: (value: unknown) => void; failed: (error: unknown) => void}>
> = {};
let fetches = 0;
/** What the loaders return: settles at once, so that an action ends with its effects. */
const createAnswer = (load: Load) => {
  fetches++;
  return {
    then: (found: (value: unknown) => void, failed: (error: unknown) => void) => {
      answers[load] = {found, failed};
    },
  };
};
const element = {displayName: 'App'};
const names = new Map([['1:1', 'count']]);
const moduleLoader = () => createAnswer('module');
const load: Record<Load, () => unknown> = {
  names: () => (loadHookNames as any)(element, [], () => createAnswer('names'), null),
  module: () => (loadModule as any)(moduleLoader),
};

/** React waits for a promise of its own, whose jobs come after the callbacks of the cache. */
const settle = async () => {
  for (let job = 0; job < 4; job++) await null;
  // React holds back what comes shortly after a fallback, and the host has no timer for it.
  world.advance(300);
  world.settle();
};

const root = createRoot();
const shown: Record<Load, boolean> = {names: false, module: false};
/** The timers that give up. */
const limits: Partial<Record<Load, number>> = {};
const Panel = ({type}: {type: Load}) => {
  let value: unknown;
  try {
    value = load[type]();
  } catch (error) {
    // The module that is missing goes to an error boundary in DevTools.
    if (error !== 'missing') throw error;
  }
  return React.createElement('p', {value: value ? 'found' : 'failed'});
};
const render = async () => {
  const panels = (['names', 'module'] as const)
    .filter(type => shown[type])
    .map(type =>
      React.createElement(
        React.Suspense,
        {key: type, fallback: React.createElement('p', {value: 'pending'})},
        React.createElement(Panel, {type}),
      ),
    );
  flushSync(() => root.render(panels));
  await settle();
};

export const show = async (type: Load) => {
  // The two caches don't know each other, so their order doesn't matter.
  if (shown[type] || (type === 'module' && shown.names)) return;
  shown[type] = true;
  const before = world.timers.map(({id}) => id);
  await render();
  limits[type] = world.timers.find(({id}) => !before.includes(id))!.id;
};

export const answer = async (type: Load, isFound: boolean) => {
  const callbacks = answers[type];
  if (callbacks === undefined) return;
  delete answers[type];
  if (isFound) callbacks.found(type === 'names' ? names : {});
  else callbacks.failed('missing');
  await settle();
};

/**
 * The browser fires timers.
 * @fair
 */
export const giveUp = async (type: Load) => {
  const limit = world.timers.find(({id}) => id === limits[type]);
  if (limit === undefined) return;
  world.timers = world.timers.filter(timer => timer !== limit);
  limit.run();
  await settle();
};

/** React numbers its tasks, so without a bound the states never end. */
let renders = 0;

/** Another render asks for nothing again. */
export const renderAgain = async () => {
  if (renders === 1) return;
  renders++;
  await render();
};

export const loadsOnce = () =>
  fetches === (['names', 'module'] as const).filter(type => shown[type]).length;

const getStatus = (type: Load): Status => {
  if (!shown[type]) return 'idle';
  const index = type === 'names' || !shown.names ? 0 : 1;
  return root.container.children.filter((child: any) => !child.hidden)[index]?.value;
};

/** What loads has a timer that ends it. */
export const endsSometime = () =>
  (['names', 'module'] as const).every(
    type => getStatus(type) !== 'pending' || world.timers.some(({id}) => id === limits[type]),
  );

/** @refines ./Loading.tla */
export const refinesLoading = () => ({
  status: {names: getStatus('names'), module: getStatus('module')},
  open: new Set(Object.keys(answers)),
});
