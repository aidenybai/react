// @mutant react-reconciler/src/ReactFiberUnwindWork.js :: popProvider(context, workInProgress); => void context;
import {createRoot, flushSync, React, world, type HostNode} from '../../src/tree.ts';

const count = 2;
/**
 * How many errors there are at most. To bound the states, the second one is in a
 * render.
 */
const limit = 2;
/** Where a component throws: while it renders, or in a method, effect or ref of it. */
type Place =
  | 'render'
  | 'transition'
  | 'constructor'
  | 'getDerivedStateFromProps'
  | 'updater'
  | 'shouldComponentUpdate'
  | 'getSnapshotBeforeUpdate'
  | 'componentDidUpdate'
  | 'componentWillUnmount'
  | 'ref'
  | 'layout'
  | 'layout cleanup'
  | 'passive'
  | 'passive cleanup';

const {createElement} = React;
const Depth = React.createContext(0);
const failure = new Error('The error of the test');

/** The component that throws next, and where. */
let target = 0;
let errors = 0;
let place: Place | null = null;
let broken: ReadonlyArray<number> = [];
/** How many layout effects and passive effects of components are on. */
let layout = 0;
let passive = 0;
/** What the boundary above each component provides was not what the component read. */
let isTorn = false;

const setters: Array<{mark: (isMarked: boolean) => void; throwNow: () => void}> = [];
const boundaries: Array<any> = [];

const fail = (level: number, now: Place) => {
  if (target !== level || place !== now) return;
  // The error removes the component, and so runs its cleanups once more.
  if (now.endsWith('cleanup') || now === 'componentWillUnmount') target = 0;
  throw failure;
};

class Methods extends React.Component {
  declare props: {level: number; turn: number};
  state = {turn: 0};
  constructor(props: any) {
    super(props);
    fail(props.level, 'constructor');
  }
  static getDerivedStateFromProps({level}: any) {
    fail(level, 'getDerivedStateFromProps');
    return null;
  }
  shouldComponentUpdate() {
    fail(this.props.level, 'shouldComponentUpdate');
    return true;
  }
  getSnapshotBeforeUpdate() {
    fail(this.props.level, 'getSnapshotBeforeUpdate');
    return null;
  }
  componentDidUpdate() {
    fail(this.props.level, 'componentDidUpdate');
  }
  componentWillUnmount() {
    fail(this.props.level, 'componentWillUnmount');
  }
  render() {
    return null;
  }
}

const Cell = ({level}: {level: number}) => {
  const [isMarked, mark] = React.useState(false);
  const [turn, setTurn] = React.useState(0);
  if (React.useContext(Depth) !== level) isTorn = true;
  setters[level] = {
    mark,
    throwNow: () =>
      setTurn((value: number) => {
        fail(level, 'updater');
        return value + 1;
      }),
  };
  fail(level, 'render');
  fail(level, 'transition');
  React.useLayoutEffect(() => {
    fail(level, 'layout');
    return () => fail(level, 'layout cleanup');
  }, [turn]);
  React.useEffect(() => {
    fail(level, 'passive');
    return () => fail(level, 'passive cleanup');
  }, [turn]);
  React.useLayoutEffect(() => {
    layout++;
    return () => {
      layout--;
    };
  }, []);
  React.useEffect(() => {
    passive++;
    return () => {
      passive--;
    };
  }, []);
  const isRemount = place === 'constructor' || place === 'componentWillUnmount';
  return createElement(
    'cell',
    {
      value: isMarked,
      ref: (node: unknown) => {
        if (node !== null) fail(level, 'ref');
      },
    },
    createElement(Methods as any, {key: isRemount ? turn : 'same', level, turn}),
  );
};

const Fallback = ({level}: {level: number}) => {
  if (React.useContext(Depth) !== level - 1) isTorn = true;
  if (broken.includes(level)) throw new Error('The fallback throws too');
  return createElement('fallback', null);
};

class Boundary extends React.Component {
  declare props: {level: number; children: unknown};
  state = {hasFailed: false};
  static getDerivedStateFromError() {
    return {hasFailed: true};
  }
  render() {
    const {level, children} = this.props;
    boundaries[level] = this;
    return createElement(
      'boundary',
      null,
      this.state.hasFailed ? createElement(Fallback, {level}) : children,
    );
  }
}

const build = (level: number): any =>
  level > count
    ? null
    : createElement(
        Boundary as any,
        {level},
        createElement(
          Depth.Provider,
          {value: level},
          createElement(Cell, {level}),
          build(level + 1),
        ),
      );

const root = createRoot();
flushSync(() => root.render(build(1)));
world.settle();

/** Each boundary on the page: whether it shows its fallback, and the state of its component. */
const readPage = () => {
  const levels: Array<{hasFailed: boolean; isMarked: boolean}> = [];
  let nodes: ReadonlyArray<HostNode> = root.container.children;
  while (nodes.length > 0) {
    const [boundary] = nodes.filter(node => node.type === 'boundary');
    if (boundary === undefined) break;
    const cell = boundary.children.find(node => node.type === 'cell');
    levels.push({hasFailed: cell === undefined, isMarked: cell?.value === true});
    nodes = boundary.children;
  }
  return levels;
};
const isMounted = (level: number) => {
  const boundary = readPage()[level - 1];
  return boundary !== undefined && !boundary.hasFailed;
};

let isPrepared = false;
/** Before the first error, both components change their state, and some fallbacks start to throw. */
export const prepare = (isMarked: boolean, throwing: 'inner' | 'outer' | 'both' | 'none') => {
  if (isPrepared || errors > 0) return;
  isPrepared = true;
  broken = throwing === 'both' ? [1, 2] : throwing === 'none' ? [] : [throwing === 'outer' ? 1 : 2];
  if (!isMarked) return;
  flushSync(() => {
    setters[1].mark(true);
    setters[2].mark(true);
  });
  world.settle();
};

/** One update, in which the component throws. */
export const throwError = (level: 1 | 2, where: Place) => {
  if (errors === limit || (errors > 0 && where !== 'render') || !isMounted(level)) return;
  errors++;
  target = level;
  place = where;
  if (where === 'transition')
    world.event(() => React.startTransition(() => setters[level].throwNow()));
  else flushSync(() => setters[level].throwNow());
  world.settle();
  target = 0;
  place = null;
  // React reports the error, once, to the callback of the root for its kind.
  const kind = readPage().length === 0 ? 'uncaught' : 'caught';
  const reported = root.errors.splice(0).filter(({error}) => error === failure);
  if (broken.length === 0 && (reported.length !== 1 || reported[0].kind !== kind))
    throw new Error(`The error is reported ${reported.length} times`);
};

export const reset = () => {
  const failed = readPage().findIndex(({hasFailed}) => hasFailed) + 1;
  if (failed > 0) flushSync(() => boundaries[failed].setState({hasFailed: false}));
  else if (readPage().length === 0) flushSync(() => root.render(build(1)));
  world.settle();
};

/** Unwinding takes the value of each provider that it leaves off the stack. */
export const contextIsRight = () => !isTorn;

/** What an error removes is cleaned up, once. */
export const effectsAreBalanced = () => {
  const mounted = [1, 2].filter(isMounted).length;
  return layout === mounted && passive === mounted;
};

/** @refines ./ErrorBoundaries.tla */
export const refinesErrorBoundaries = () => {
  const page = readPage();
  const select = (test: (level: {hasFailed: boolean; isMarked: boolean}) => boolean) =>
    new Set(page.flatMap((level, index) => (test(level) ? [index + 1] : [])));
  return {
    broken: new Set(broken),
    failed: select(({hasFailed}) => hasFailed),
    isDead: page.length === 0,
    marked: select(({isMarked}) => isMarked),
  };
};
