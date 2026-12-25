// The `componentStack` that `onError` gets names the component that threw and all that is around it, for each
// pair of parents, also when the component waited first or a boundary holds the error. The stacks of errors
// are empty here, so a frame is a name only. An `<Activity>` and `memo` around `forwardRef` are left out:
// ../../repros/undecided/fizz-component-stack.ts.
// @mutant react-server/src/ReactFizzComponentStack.js :: node = node.parent; => node = node.parent && node.parent.parent;
// @mutant react-server/src/ReactFizzComponentStack.js :: return describeBuiltInComponentFrame('Suspense'); => return '';
import {check} from '../../src/World.ts';
import {isFirst} from './Law.ts';
import {removeStacks} from './emptyError.ts';
import {Deferred, h, React, Render, Server, Config, world} from './Fizz.ts';

type Parent =
  | 'Plain'
  | 'Class'
  | 'Forward'
  | 'Memo'
  | 'Lazy'
  | 'main'
  | 'Suspense'
  | 'SuspenseList'
  | 'ViewTransition';

// A stack calls each component without props, to see where it is.
const Plain = (props: any) => props?.children;
class Class extends React.Component {
  render() {
    return (this as any).props.children;
  }
}
function Forward(props: any) {
  return props?.children;
}
const Memo = (props: any) => props?.children;
const Lazy = (props: any) => props?.children;
const parents: Record<Parent, any> = {
  Plain,
  Class,
  Forward: React.forwardRef(Forward),
  Memo: React.memo(Memo),
  Lazy: React.lazy(() => ({then: (resolve: any) => resolve({default: Lazy})} as any)),
  main: 'main',
  Suspense: React.Suspense,
  SuspenseList: (React as any).unstable_SuspenseList,
  ViewTransition: (React as any).ViewTransition,
};

export const namesAllParents = (outer: Parent, inner: Parent, waits: boolean) => {
  if (!isFirst()) return;
  removeStacks();
  const data = new Deferred();
  const Bad = (props: any) => {
    if (props !== undefined && waits) React.use(data);
    throw new Error('bad');
  };
  const page = h(parents[outer], null, h('i'), h(parents[inner], null, h('b'), h(Bad)));
  const stacks: Array<string> = [];
  const state = Config.createResumableState();
  const none = () => {};
  const render = new Render(() =>
    Server.createRequest(
      page,
      state,
      Config.createRenderState(state),
      Config.createRootFormatContext(undefined),
      undefined,
      (_: unknown, info: any) => {
        stacks.push(info.componentStack);
      },
      none,
      none,
      none,
      none,
      none,
    ),
  );
  world.settle();
  data.resolve();
  world.settle();
  check(render.problems.length === 0, 'the stream fails');
  check(stacks.length === 1, 'the error is reported once');
  check(stacks[0] === `\nBad\n${inner}\n${outer}`, `a stack with other names: ${stacks[0]}`);
};
