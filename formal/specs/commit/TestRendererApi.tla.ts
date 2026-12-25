// @mutant react-test-renderer/src/ReactFiberConfigTestHost.js :: const mockNode = createNodeMock({ => const mockNode = null && createNodeMock({
// @mutant react-test-renderer/src/ReactTestRenderer.js :: instance: node.stateNode, => instance: null,
import {world} from '../../src/World.ts';
import * as React from '../../.source/commit-test/packages/react/src/ReactClient.js';
import * as TestRenderer from '../../.source/commit-test/packages/react-test-renderer/src/ReactTestRenderer.js';

/**
 * The API of `react-test-renderer` beside `toJSON`: mocks for refs, the instances of classes,
 * searches, `toTree`, `update` and `unmount`. The app is a class around elements, whose letters are
 * their types.
 */
type Content = '' | 'a' | 'aa' | 'ab';
type Mock = 'none' | 'object' | 'null';

const h: any = React.createElement;
let isUsed = false;
let problem = '';
const expect = (what: string, got: unknown, wanted: unknown) => {
  if (JSON.stringify(got) !== JSON.stringify(wanted) && problem === '') {
    problem = `${what} is ${JSON.stringify(got)}, not ${JSON.stringify(wanted)}`;
  }
};
const throws = (run: () => unknown) => {
  try {
    run();
    return false;
  } catch {
    return true;
  }
};

/** What the ref of each element has, by its key. */
let refs: Record<string, any> = {};
const instances = new Set<unknown>();
class App extends React.Component {
  render() {
    instances.add(this);
    const {content} = this.props as any;
    return [...content].map((type, index) =>
      h(type, {
        key: index,
        value: index,
        ref: (value: unknown) => {
          refs[index] = value;
          return () => void delete refs[index];
        },
      }),
    );
  }
}

const mount = (content: Content, mock: Mock) => {
  const asked: Array<string> = [];
  const createNodeMock = ({type, props}: any) => {
    asked.push(`${type}${props.value}`);
    return mock === 'null' ? null : {mocks: type};
  };
  const options = mock === 'none' ? undefined : {createNodeMock};
  let renderer: any;
  world.event(() => {
    renderer = TestRenderer.create(h(App, {content}), options as any);
  });
  world.settle();
  return {renderer, asked};
};
const checkTree = (renderer: any, content: Content, mock: Mock) => {
  const types = [...content];
  const mocks = Object.fromEntries(
    types.map((type, index) => [index, mock === 'object' ? {mocks: type} : null]),
  );
  expect('What the refs have', refs, mocks);
  const {root} = renderer;
  const [app] = instances;
  if (instances.size !== 1 || root.instance !== app || renderer.getInstance() !== app) {
    problem = 'The instance is another one';
  }
  expect('The props', root.props, {content});
  expect(
    'The types',
    root.children.map((child: any) => child.type),
    types,
  );
  for (const type of ['a', 'b']) {
    const count = types.filter(other => other === type).length;
    expect(`All ${type}`, root.findAllByType(type).length, count);
    // One and only one is what `findByType` promises.
    expect(
      `No single ${type}`,
      throws(() => root.findByType(type)),
      count !== 1,
    );
    expect(
      `No ${type}`,
      throws(() => root.find((node: any) => node.type === type)),
      count !== 1,
    );
  }
  types.forEach((type, index) => {
    const node = root.findByProps({value: index});
    expect(`Node ${index}`, [node.type, node.instance], [type, mocks[index]]);
    if (node.parent !== root) problem = 'The parent is another one';
  });
  const tree = renderer.toTree();
  if (tree.type !== App || tree.instance !== app) problem = 'toTree has another instance';
  // One child stands for itself, and none is null.
  const rendered = [tree.rendered ?? []].flat();
  expect(
    'toTree',
    rendered.map((node: any) => `${node.nodeType} ${node.type}`),
    types.map(type => `host ${type}`),
  );
};

/** `update` keeps the instance and `unmount` leaves nothing. */
export const use = (before: Content, after: Content, mock: Mock) => {
  if (isUsed) return;
  isUsed = true;
  const {renderer, asked} = mount(before, mock);
  checkTree(renderer, before, mock);
  if (mock !== 'none') {
    const wanted = [...before].map((type, index) => `${type}${index}`);
    expect('The mocks', [...new Set(asked)].sort(), wanted.sort());
  }
  world.event(() => renderer.update(h(App, {content: after})));
  world.settle();
  checkTree(renderer, after, mock);
  world.event(() => renderer.unmount());
  world.settle();
  expect('What the refs have after unmount', refs, {});
  expect(
    'What is left',
    [renderer.toJSON(), renderer.toTree(), renderer.getInstance()],
    [null, null, null],
  );
  if (!throws(() => renderer.root)) problem = 'There is a root after unmount';
};

export const keepsItsPromises = () => problem === '';
