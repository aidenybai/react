// @mutant react-devtools-facade/src/DevToolsFacadeTreeTools.js :: uid = fiberToUid.get(alt); => uid = null;
// @mutant react-devtools-facade/src/DevToolsFacadeTreeTools.js :: nodes[j].nextSibling = getUid(children[i + 1]); => nodes[j].nextSibling = null;
// @mutant react-devtools-facade/src/DevToolsFacade.js :: mountedRoots.delete(root); => void 0;
// @mutant react-devtools-facade/src/DevToolsFacadeProfilerTools.js :: pendingPassive.set(root, record); => void 0;
import {createRoot, flushSync, React, Reconciler, world} from '../../src/devtools-react.ts';
import '../../src/devtools-globals.ts';
import {installFacade} from '../../.source/devtools/packages/react-devtools-facade/src/DevToolsFacade.js';
import {createTools} from '../../.source/devtools/packages/react-devtools-facade/src/DevToolsFacadeTools.js';

const facade = (installFacade as any)({});
(globalThis as any).__REACT_DEVTOOLS_GLOBAL_HOOK__ = facade.hook;
(Reconciler as any).injectIntoDevTools();
const tools = (createTools as any)(facade);

const h = React.createElement as any;
const App = ({children}: any) => {
  React.useEffect(() => {});
  return children;
};
const Leaf = () => null;
type Page = 'list' | 'reversed' | 'shorter' | 'empty';
const pages: Record<Page, () => unknown> = {
  list: () => h(App, null, h(Leaf, {key: 1}), h('p', {key: 2}, h(Leaf))),
  reversed: () => h(App, null, h('p', {key: 2}, h(Leaf)), h(Leaf, {key: 1})),
  shorter: () => h(App, null, h('p', {key: 2}, 'text')),
  empty: () => null,
};

const render = (root: any, page: Page) => {
  flushSync(() => root.render(pages[page]()));
  world.settle();
};

/**
 * React and the facade keep what they saw, so each of the checks below is an
 * action. One of them runs, from the start.
 */
let isOver = false;
const isFirst = () => !isOver && (isOver = true);

/** An invariant instead of an error, which tla-ts reports in seconds and not in minutes. */
let failure: string | null = null;
const check = (isRight: boolean, message: string) => {
  if (!isRight) failure ??= message;
};
export const neverFails = () => failure === null;

/** The nodes as text, by the links between them. */
const showNodes = (nodes: ReadonlyArray<any>): string => {
  const show = (uid: string | null): string => {
    if (uid === null) return '';
    const {type, name, key, firstChild, nextSibling} = nodes.find(node => node.uid === uid);
    return `<${type} ${name} ${key}>${show(firstChild)}</>${show(nextSibling)}`;
  };
  return show(nodes[0].uid);
};

const types: Record<number, string> = {0: 'function', 3: 'root', 5: 'host', 6: 'text'};
const getName = ({tag, type}: any) =>
  tag === 0 ? type.name : tag === 5 ? type : tag === 3 ? 'createRoot()' : 'Unknown';
const listFibers = (fiber: any, depth: number): Array<any> => {
  const fibers = [fiber];
  if (depth > 0)
    for (let child = fiber.child; child !== null; child = child.sibling)
      fibers.push(...listFibers(child, depth - 1));
  return fibers;
};
const showFiber = (fiber: any, depth: number): string => {
  let children = '';
  if (depth > 0)
    for (let child = fiber.child; child !== null; child = child.sibling)
      children += showFiber(child, depth - 1);
  return `<${types[fiber.tag]} ${getName(fiber)} ${fiber.key}>${children}</>`;
};

/** The snapshot is the tree of fibers, as deep as the caller asks. */
export const listsTree = (before: Page, after: Page, depth: 0 | 2 | 20) => {
  if (!isFirst()) return;
  const root = createRoot();
  render(root, before);
  tools.getComponentTree();
  render(root, after);
  const nodes = tools.getComponentTree(depth);
  if (after === 'empty') {
    check(nodes.error === 'No mounted React roots found', 'an empty page has no tree');
    return;
  }
  const expected = showFiber(root.fiberRoot.current, depth);
  check(showNodes(nodes) === expected, `${showNodes(nodes)} is not ${expected}`);
  check(new Set(nodes.map(({uid}: any) => uid)).size === nodes.length, 'a uid is used twice');
};

/** A component that stays keeps its uid, and a new one gets another. */
export const keepsUids = (first: Page, second: Page) => {
  if (!isFirst()) return;
  const root = createRoot();
  const known = new Map<string, any>();
  for (const page of [first, second, first]) {
    render(root, page);
    if (page === 'empty') continue;
    const nodes = tools.getComponentTree();
    listFibers(root.fiberRoot.current, 20).forEach((fiber, index) => {
      const {uid} = nodes[index];
      const old = known.get(uid);
      check(
        old === undefined || old === fiber || old === fiber.alternate,
        `${uid} is another component`,
      );
      for (const [other, seen] of known)
        check(other === uid || (seen !== fiber && seen !== fiber.alternate), `${uid} was ${other}`);
      known.set(uid, fiber);
    });
  }
};

/** Parents, details and hosts agree with the tree. */
export const agrees = (before: Page, after: 'list' | 'reversed' | 'shorter') => {
  if (!isFirst()) return;
  const root = createRoot();
  render(root, before);
  render(root, after);
  const nodes: Array<any> = tools.getComponentTree();
  listFibers(root.fiberRoot.current, 20).forEach((fiber, index) => {
    const {uid, name, type} = nodes[index];
    const parents = [];
    for (let parent = fiber.return; parent !== null; parent = parent.return)
      parents.push(getName(parent));
    const stack = tools.getParentStack(uid).map((parent: any) => parent.name);
    check(stack.join() === parents.join(), `${uid} is in ${stack}`);
    const info = tools.getComponentByUid(uid);
    check(info.uid === uid && info.name === name && info.type === type, `${uid} is ${info.name}`);
    if (type === 'host' || type === 'text')
      check(
        tools.getComponentByHostInstance(fiber.stateNode).uid === uid,
        `${uid} has another host`,
      );
    const owners = tools.getOwnerStack(uid);
    check(owners.length === 0, `${uid} has ${owners.length} owners`);
  });
};

/** The pages of a search are the whole result, cut in pieces. */
export const pagesSearch = (page: Page, name: 'leaf' | 'P' | 'none', size: 1 | 2 | 3) => {
  if (page === 'empty' || !isFirst()) return;
  const root = createRoot();
  render(root, page);
  const all = tools.findComponents(name, undefined, 1, 10);
  const expected = tools
    .getComponentTree()
    .filter(
      (node: any) => node.type !== 'text' && node.name.toLowerCase().includes(name.toLowerCase()),
    )
    .map(({uid}: any) => uid);
  const list = ({results}: any) => results.map(({uid}: any) => uid);
  check(list(all).join() === expected.join(), `finds ${list(all)}`);
  const found = [];
  const {totalPages} = tools.findComponents(name, undefined, 1, size);
  for (let index = 1; index <= totalPages; index++)
    found.push(...list(tools.findComponents(name, undefined, index, size)));
  check(found.join() === expected.join(), `the pages have ${found}`);
  check(tools.findComponents(name, undefined, 9, size).page === totalPages, 'a page too far');
};

/**
 * A trace has the commits between start and stop. Which components a commit
 * lists is left out: https://github.com/react/react/pull/38072 is open.
 */
export const recordsCommits = (second: Page, third: Page) => {
  if (!isFirst()) return;
  const root = createRoot();
  render(root, 'list');
  check(tools.stopProfiling().error !== undefined, 'nothing to stop');
  tools.startProfiling('trace');
  check(tools.startProfiling('other').error !== undefined, 'started twice');
  render(root, second);
  render(root, third);
  check(tools.stopProfiling().commits === 2, 'two commits');
  render(root, 'list');
  const rows = tools.getTraceOverview('trace');
  check(rows.length === 2, `${rows.length} rows`);
  for (const {commit, passiveDuration} of rows) {
    // Only a commit with effects has them.
    const hasEffects = [second, third][commit] !== 'empty';
    const {components} = tools.getCommitReport('trace', commit);
    check(!hasEffects || typeof passiveDuration === 'number', 'the effects have a duration');
    components.forEach((component: any, index: number) =>
      check(
        index === 0 || components[index - 1].actualDuration >= component.actualDuration,
        'the slowest comes first',
      ),
    );
  }
  check(tools.getCommitReport('trace', 2).error !== undefined, 'there is no third commit');
};
