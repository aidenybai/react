// @mutant react-reconciler/src/ReactFiberCommitWork.js :: hostParent = deletedFiber.stateNode.containerInfo; => void 0;
// @mutant react-reconciler/src/ReactFiberCommitEffects.js :: instance.__reactInternalSnapshotBeforeUpdate = snapshot; => void 0;
import {createPortal} from '../../.source/commit/packages/react-reconciler/src/ReactPortal.js';
import {createRoot, flushSync, Host, React, show, world} from '../../src/commit-stable.ts';
import {check} from '../../src/World.ts';
import {parseTree, type TreeNode} from '../../src/commit-trees.ts';

/**
 * An app that goes from one tree to another and back, with parts of all kinds inside each other.
 * `C` and `D` are classes, `U` sets its state in a layout effect, `P` is a portal into another
 * container, `H` a hidden and `V` a visible `<Activity>`, `p`, `a` and `b` are elements.
 */
type Tree =
  | ''
  | 'C(a)'
  | 'C(P(a))b'
  | 'C(D(a)b)'
  | 'D(b)C(a)'
  | 'P(a)'
  | 'p(P(a)b)'
  | 'p(U(P(a)))'
  | 'U(a)'
  | 'p(C(H(D(a))))'
  | 'p(C(V(D(a))))'
  | 'H(C(P(a)))'
  | 'V(U(p(P(b))))';

/** The instances that are mounted for the user, by the type of the component. */
let live: Array<string> = [];
let problem = '';
const report = (message: string) => {
  if (problem === '') problem = message;
};
const mount = (type: string) => {
  if (live.includes(type)) report(`${type} mounts twice`);
  live = [...live, type];
};
const unmount = (type: string) => {
  if (!live.includes(type)) report(`${type} unmounts without a mount`);
  live = live.filter(other => other !== type);
};

let commits = 0;
Host.host.beforeCommit = () => {
  commits++;
};
class Component extends React.Component {
  declare props: {type: string; version: number; children: unknown};
  componentDidMount() {
    mount(this.props.type);
  }
  getSnapshotBeforeUpdate(before: {version: number}) {
    return `${before.version} ${commits}`;
  }
  componentDidUpdate(before: {version: number}, _state: unknown, snapshot: string) {
    if (!live.includes(this.props.type)) report('An update of a component that is not mounted');
    if (snapshot !== `${before.version} ${commits}`) report(`The snapshot is ${snapshot}`);
  }
  componentWillUnmount() {
    unmount(this.props.type);
  }
  render() {
    return this.props.children;
  }
}
const Updates = ({children}: {children: unknown}) => {
  const [value, setValue] = React.useState(0);
  React.useLayoutEffect(() => {
    mount('U');
    setValue(1);
    return () => unmount('U');
  }, []);
  return [React.createElement('u', {key: 'u', value}), children];
};

const toElements = (
  nodes: ReadonlyArray<TreeNode>,
  target: unknown,
  version: number,
): Array<unknown> =>
  nodes.map(({type, children}) => {
    const inner = toElements(children, target, version);
    if (type === 'C' || type === 'D') {
      return React.createElement(Component, {key: type, type, version}, inner);
    }
    if (type === 'U') return React.createElement(Updates, {key: type}, inner);
    if (type === 'P') return createPortal(inner, target, null, type as any);
    if (type === 'H' || type === 'V') {
      const mode = type === 'H' ? 'hidden' : 'visible';
      return React.createElement(React.Activity, {key: 'activity', mode}, inner);
    }
    return React.createElement(type, {key: type}, inner);
  });

const open = () => {
  const root = createRoot();
  const target = Host.createHostContainer();
  let version = 0;
  return {
    go: (tree: Tree | null) => {
      const elements = tree === null ? null : toElements(parseTree(tree), target, ++version);
      flushSync(() => root.render(elements));
    },
    print: () => `${show(root.container)} | ${show(target)}`,
  };
};
/** The components that a user sees. */
const getLive = (nodes: ReadonlyArray<TreeNode>): Array<string> =>
  nodes.flatMap(({type, children}) =>
    type === 'H' ? [] : [...(/[CDU]/.test(type) ? [type] : []), ...getLive(children)],
  );

let isUsed = false;
export const goesThereAndBack = (first: Tree, second: Tree) => {
  if (isUsed) return;
  isUsed = true;
  const expected = [first, second].map(tree => {
    const fresh = open();
    fresh.go(tree);
    world.settle();
    const screen = fresh.print();
    fresh.go(null);
    world.settle();
    check(live.length === 0 && fresh.print() === ' | ', 'Nothing is left of an app that is gone');
    return screen;
  });
  const app = open();
  for (const turn of [0, 1, 0]) {
    const tree = [first, second][turn];
    app.go(tree);
    // The state that a layout effect sets is there before the browser can paint. What is hidden may
    // come later.
    if (!tree.includes('H') && app.print() !== expected[turn])
      report(`${app.print()} instead of ${expected[turn]}`);
    if ([...live].sort().join() !== getLive(parseTree(tree)).sort().join()) {
      report(`${live} are mounted in ${tree}`);
    }
    world.settle();
    if (app.print() !== expected[turn]) report(`${app.print()} instead of ${expected[turn]}`);
  }
};

export const endsAsANewApp = () => problem === '';
