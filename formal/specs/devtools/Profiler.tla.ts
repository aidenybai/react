// @mutant react-devtools-shared/src/devtools/views/Profiler/CommitTreeBuilder.js :: node.children = Array.from(children); => void children;
// @mutant react-devtools-shared/src/backend/fiber/renderer.js :: if (!shouldBailoutWithPendingOperations()) { => if (pendingOperations.length > 0) {
// @mutant react-devtools-shared/src/devtools/views/Profiler/FlamegraphChartBuilder.js :: rightOffset -= childChartNode.treeBaseDuration; => void childChartNode;
import {
  connect,
  createRoot,
  flushSync,
  install,
  React,
  Reconciler,
  showFibers,
  wires,
  world,
} from '../../src/devtools.ts';
import {check} from '../../src/World.ts';
import {isSame} from '../../src/devtools-values.ts';
import {
  prepareProfilingDataExport,
  prepareProfilingDataFrontendFromExport,
} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/Profiler/utils.js';

type Page = 'list' | 'reversed' | 'nested' | 'waits' | 'empty';

const limit = 2;
const hook = install([]);
(Reconciler as any).injectIntoDevTools();
const never = new Promise(() => {});
const h = React.createElement as any;
const App = ({children}: any) => {
  world.advance(1);
  return children;
};
const Leaf = () => {
  world.advance(2);
  return null;
};
const Wait = () => {
  throw never;
};
/** Whether `Leaf` renders again is up to the profile: its element stays the same. */
const leaf = h(Leaf, {key: 1});
const pages: Record<Page, () => unknown> = {
  list: () => h(App, null, leaf, h('p', {key: 2}, h(Leaf))),
  reversed: () => h(App, null, h('p', {key: 2}, h(Leaf)), leaf),
  nested: () => h(App, null, h(App, {key: 3}, leaf, h(Leaf))),
  waits: () => h(App, null, h(React.Suspense, {key: 4, fallback: h(Leaf)}, h(Wait))),
  empty: () => null,
};

const root = createRoot();
const names: Record<string, Page> = {'': 'empty'};
const show = (page: Page) => {
  flushSync(() => root.render(pages[page]()));
  world.settle();
};
for (const page of ['list', 'reversed', 'nested', 'waits'] as const) {
  show(page);
  names[showFibers([root], {types: [], names: []})] = page;
}
show('empty');
show('list');
const devtools = connect(hook);
devtools.settle();
const {profilerStore} = devtools.store;

let page: Page = 'list';
let commits = 0;
let isStarted = false;
let recording = false;
let waiting = false;
/** What the page showed after each commit of the recording. */
let log: Array<Page> = [];

/** Without logs in effects: see repros/bugs/devtools-profiler-effect-logs.ts. */
export const commit = (next: Page) => {
  if (commits === limit || (page === 'empty' && next === 'empty')) return;
  // A profile that is done doesn't change. The page can be gone when the user looks at it.
  if (profilerStore.profilingData !== null && !recording && next !== 'empty') return;
  // Before the user starts, one other page is enough: a profile can begin with any.
  if (!isStarted && next !== 'waits') return;
  commits++;
  show(next);
  page = next;
  if (recording) log.push(next);
};

/** With something on the screen: see repros/bugs/devtools-empty-root-filters.ts. */
export const start = () => {
  if (profilerStore.isProfilingBasedOnUserInput || recording || waiting || page === 'empty') return;
  devtools.settle();
  profilerStore.startProfiling();
  isStarted = true;
};

export const begin = () => {
  if (!profilerStore.isProfilingBasedOnUserInput || recording || page === 'empty') return;
  devtools.settleBackend();
  recording = true;
  log = [];
};

/**
 * After the news of the start has arrived: before that, the store logs the stack of
 * an error, which tla-ts can't read (repros/gaps/devtools-error-stack.tla.ts).
 */
export const stop = () => {
  if (!profilerStore.isProfilingBasedOnUserInput || !recording) return;
  if (!profilerStore._isBackendProfiling) return;
  profilerStore.stopProfiling();
  waiting = true;
};

/** @fair */
export const end = () => {
  if (profilerStore.isProfilingBasedOnUserInput || !recording) return;
  devtools.settleBackend();
  recording = false;
};

/** Some messages of a recording can arrive before others. */
export const deliver = () => {
  if (recording && wires.toStore.length > 0) devtools.deliver();
};

const getRoots = (): Array<any> =>
  profilerStore.profilingData === null
    ? []
    : [...profilerStore.profilingData.dataForRoots.values()].sort((a, b) => a.rootID - b.rootID);

const getTree = (rootID: number, commitIndex: number) =>
  profilerStore.profilingCache.getCommitTree({rootID, commitIndex});

const showTree = ({nodes, rootID}: any): string => {
  const showNode = (id: number): string => {
    const {children, displayName, key} = nodes.get(id);
    const name = `${displayName ?? 'root'}${key === null ? '' : `:${key}`}`;
    return `<${name}>${children.map(showNode).join('')}</>`;
  };
  return nodes.has(rootID) ? showNode(rootID) : '';
};

/** In the flamegraph each component covers its children, and siblings don't overlap. */
const drawsFlames = () =>
  getRoots().every(({rootID, commitData}) =>
    commitData.every((_: unknown, commitIndex: number) => {
      const commitTree = getTree(rootID, commitIndex);
      const {rows, idToDepthMap} = profilerStore.profilingCache.getFlamegraphChartData({
        rootID,
        commitIndex,
        commitTree,
      });
      const bars = new Map<number, any>(rows.flat().map((bar: any) => [bar.id, bar]));
      const {nodes} = commitTree;
      return [...nodes.values()].every(({id, children, parentID}: any) => {
        if (id !== rootID && bars.get(id) === undefined) return false;
        if (parentID !== 0 && idToDepthMap.get(id) !== (idToDepthMap.get(parentID) ?? 0) + 1)
          return false;
        let end = id === rootID ? 0 : bars.get(id).offset;
        return (
          children.every((child: number) => {
            const {offset, treeBaseDuration} = bars.get(child);
            const fits = offset >= end;
            end = offset + treeBaseDuration;
            return fits;
          }) &&
          (id === rootID || end <= bars.get(id).offset + bars.get(id).treeBaseDuration)
        );
      });
    }),
  );

/** The ranked chart has the components that rendered, the slowest first. */
const ranksComponents = () =>
  getRoots().every(({rootID, commitData}) =>
    commitData.every(({fiberActualDurations, fiberSelfDurations}: any, commitIndex: number) => {
      const commitTree = getTree(rootID, commitIndex);
      const {nodes, maxValue} = profilerStore.profilingCache.getRankedChartData({
        rootID,
        commitIndex,
        commitTree,
      });
      const rendered = [...fiberActualDurations.keys()].filter(id => id !== rootID);
      return (
        rendered.length === nodes.length &&
        nodes.every(
          ({id, value}: any, index: number) =>
            rendered.includes(id) &&
            value === fiberSelfDurations.get(id) &&
            value <= (nodes[index - 1]?.value ?? maxValue),
        )
      );
    }),
  );

/** A profile that a user saves as JSON and loads again is the same. */
const survivesExport = () => {
  const data = profilerStore.profilingData;
  if (data === null) return true;
  const text = JSON.stringify((prepareProfilingDataExport as any)(data));
  const loaded = (prepareProfilingDataFrontendFromExport as any)(JSON.parse(text));
  return isSame(loaded.dataForRoots, data.dataForRoots);
};

/** What the Profiler shows for each commit of the last profile. */
let shown: Array<Page | string> = [];

/**
 * The views build their charts when they render, and keep them.
 * @fair
 */
export const arrive = () => {
  if (!waiting || recording) return;
  devtools.settle();
  waiting = false;
  shown = getRoots().flatMap(({rootID, commitData, operations}) => {
    if (commitData.length !== operations.length) return ['misaligned'];
    return commitData.map(
      (_: unknown, commitIndex: number) => names[showTree(getTree(rootID, commitIndex))],
    );
  });
  check(drawsFlames(), 'a flame is out of place');
  check(ranksComponents(), 'a rank is out of place');
  check(survivesExport(), 'the file has another profile');
};

/** @refines ./Profiler.tla */
export const refinesProfiler = () => ({
  page,
  commits,
  wanted: profilerStore.isProfilingBasedOnUserInput,
  recording,
  waiting,
  log: [...log],
  shown: profilerStore.profilingData === null ? [] : shown,
});
