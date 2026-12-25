// @mutant react-reconciler/src/ReactFiberHotReloading.js :: if (prevFamily !== undefined && prevFamily === resolve(nextType)) { => if (false) {
// @mutant react-reconciler/src/ReactFiberHotReloading.js :: } else if (updatedFamilies.has(family)) { => } else if (false) {
import '../../src/treeConsole.ts';
import {createRoot, flushSync, React, world, type HostNode} from '../../src/treeDev.ts';
import {
  scheduleRefresh,
  setRefreshHandler,
} from '../../.source/tree-dev/packages/react-reconciler/src/ReactFiberHotReloading.js';

/**
 * A developer edits a component that is on the page twice, once under a memo
 * that bails out. `edit` does what `ReactFreshRuntime.js` does: it registers the
 * new types with their family, and says which families are new and which are
 * stale, as they are when the edit changes the hooks.
 */
type Kind = 'function' | 'memo' | 'compared memo' | 'forwardRef' | 'class' | 'lazy';

const {createElement} = React;
const limit = 2;
const families = new Map<unknown, {current: unknown}>();
setRefreshHandler((type: unknown) => families.get(type));
const family = {inner: {current: null as unknown}, outer: {current: null as unknown}};

let kind: Kind | null = null;
let version = 0;
/** What the state of the first one has to be. The second one has none. */
let count = 0;
let increment: () => void = () => {};
let mounted = 0;
/** Whether the parent still has the types from before an edit. */
let isBehind = false;

const define = (what: Kind, current: number): {inner: any; outer: any} => {
  const Component = ({id}: {id: number}) => {
    const [value, update] = React.useState(0);
    if (id === 1) increment = () => update((before: number) => before + 1);
    React.useEffect(() => {
      mounted++;
      return () => {
        mounted--;
      };
    }, []);
    return createElement('node', {value: `${current} ${value}`});
  };
  class Class extends React.Component {
    declare props: {id: number};
    state = {value: 0};
    componentDidMount() {
      mounted++;
    }
    componentWillUnmount() {
      mounted--;
    }
    render() {
      if (this.props.id === 1)
        increment = () =>
          (this as any).setState(({value}: {value: number}) => ({value: value + 1}));
      return createElement('node', {value: `${current} ${this.state.value}`});
    }
  }
  if (what === 'class') return {inner: Class, outer: null};
  if (what === 'memo') return {inner: Component, outer: React.memo(Component, undefined)};
  if (what === 'compared memo') return {inner: Component, outer: React.memo(Component, () => true)};
  if (what === 'forwardRef') return {inner: Component, outer: React.forwardRef(Component)};
  if (what === 'lazy') {
    const loaded = {then: (done: (module: unknown) => void) => done({default: Component})};
    return {inner: Component, outer: React.lazy(() => loaded)};
  }
  return {inner: Component, outer: null};
};
const register = ({inner, outer}: {inner: unknown; outer: unknown}) => {
  families.set(inner, family.inner);
  family.inner.current = inner;
  if (outer === null || kind === 'lazy') return;
  families.set(outer, family.outer);
  family.outer.current = outer;
};

const root = createRoot();

const Still = React.memo(({type}: {type: any}) => createElement(type, {id: 2}));
let last: {inner: any; outer: any} = {inner: null, outer: null};
const render = () => {
  const type = last.outer ?? last.inner;
  flushSync(() =>
    root.render([
      createElement(type, {key: 1, id: 1}),
      createElement(Still as any, {key: 2, type}),
      createElement('other', {key: 3}),
    ]),
  );
  world.settle();
};

export const mount = (what: Kind) => {
  if (kind !== null) return;
  kind = what;
  last = define(what, 0);
  register(last);
  render();
};

/** The parent renders again, with the types of the last edit. */
export const renderParent = () => {
  if (!isBehind) return;
  isBehind = false;
  render();
};

export const click = () => {
  if (kind === null || count === 1) return;
  count++;
  flushSync(() => increment());
};

export const edit = (keepsHooks: boolean) => {
  if (kind === null || version === limit) return;
  version++;
  last = define(kind, version);
  isBehind = true;
  register(last);
  if (!keepsHooks || kind === 'class') count = 0;
  const changed = new Set(kind === 'class' ? [family.inner] : [family.inner, family.outer]);
  world.event(() =>
    scheduleRefresh(root.fiberRoot, {
      updatedFamilies: keepsHooks ? changed : new Set(),
      staleFamilies: keepsHooks ? new Set() : changed,
    } as any),
  );
  world.settle();
};

/** Both show the last edit at once. State stays, unless the hooks changed or it is a class. */
export const showsTheLastEdit = () => {
  if (kind === null) return root.container.children.length === 0;
  const [first, second, other]: ReadonlyArray<HostNode> = root.container.children;
  return (
    first.value === `${version} ${count}` &&
    second.value === `${version} 0` &&
    other.type === 'other'
  );
};

export const effectsAreBalanced = () => mounted === (kind === null ? 0 : 2);
