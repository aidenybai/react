/**
 * Four answers of the test selectors (`react-dom/unstable_testing`) that contradict their purpose.
 * Undecided, since only the experimental builds have them, and nothing documents them. This runs
 * the source of React, which `node src/source.ts commit-dev` prepares, on `host/CommitHost.js`.
 */
import * as Selectors from '../../.source/commit-dev/packages/react-reconciler/src/ReactTestSelectors.js';
import {createRoot, flushSync, Host, React, type HostNode} from '../../src/commit-dev.ts';

let failures = 0;
const check = (title: string, run: () => {ok: boolean; got: unknown}) => {
  let result;
  try {
    result = run();
  } catch (error) {
    result = {ok: false, got: String(error)};
  }
  if (!result.ok) failures++;
  // `commit-dev.ts` turns the console off.
  const answer = `${result.ok ? 'ok ' : 'BUG'} ${title}: ${JSON.stringify(result.got)}`;
  process.stdout.write(`${answer}\n`);
};
const render = (element: unknown): any => {
  const root = createRoot();
  flushSync(() => root.render(element));
  const container = root.container as HostNode & {root: unknown};
  container.root = root.fiberRoot.current;
  return container;
};

check('Describes a `:has` selector that matches nothing', () => {
  const container = render(React.createElement('p'));
  const selector = Selectors.createHasPseudoClassSelector([Selectors.createTextSelector('text')]);
  const got = Selectors.getFindAllNodesFailureDescription(container, [selector]);
  return {ok: got !== null, got};
});

check('Has no failure to describe when the selectors match', () => {
  // Both selectors match the same node, which `findAllNodes` accepts.
  const container = render(React.createElement('p', {'data-testname': 'name'}, 'text'));
  const selectors = [
    Selectors.createTestNameSelector('name'),
    Selectors.createTextSelector('text'),
  ];
  const {length} = Selectors.findAllNodes(container, selectors);
  const got = Selectors.getFindAllNodesFailureDescription(container, selectors);
  return {ok: length === 1 && got === null, got};
});

check('Merges two rects into one that covers both', () => {
  const container = render([
    React.createElement('p', {key: 1, 'data-testname': 'rect'}),
    React.createElement('p', {key: 2, 'data-testname': 'rect'}),
  ]);
  container.children[0].rect = {x: 0, y: 10, width: 10, height: 10};
  container.children[1].rect = {x: 0, y: 0, width: 10, height: 30};
  const got = Selectors.findBoundingRects(container, [Selectors.createTestNameSelector('rect')]);
  return {ok: got.length === 1 && got[0].y === 0 && got[0].height === 30, got};
});

check('Stops observing a node that came and went', () => {
  const root = createRoot();
  const show = (names: ReadonlyArray<string>) =>
    flushSync(() =>
      root.render(names.map(key => React.createElement('p', {key, 'data-testname': 'node'}))),
    );
  show(['first']);
  const container = root.container as any;
  container.root = root.fiberRoot.current;
  Selectors.observeVisibleRects(container, [Selectors.createTestNameSelector('node')], () => {});
  show(['first', 'second']);
  show(['first']);
  const got = Host.host.observer.targets.filter((node: HostNode) => node.parent === null).length;
  return {ok: got === 0, got: `${got} observed nodes are not in the tree`};
});

process.exit(failures === 0 ? 0 : 1);
