// @mutant react-reconciler/src/ReactChildFiber.js :: child.stateNode.containerInfo === portal.containerInfo && => true &&
// @mutant react-reconciler/src/ReactFiberCommitEffects.js :: finishedWork.refCleanup = null; => void 0;
import {createPortal} from '../../.source/commit/packages/react-reconciler/src/ReactPortal.js';
import {createRoot, flushSync, Host, React, show, world} from '../../src/commit-stable.ts';

/**
 * A component with a ref and effects in a portal, inside an error boundary of the tree around the
 * portal. It goes through four changes in a row, or fails and comes back.
 */
type Change = 'update' | 'move' | 'hide' | 'remove';
type Place = 'render' | 'ref' | 'layout' | 'passive' | 'ref cleanup' | 'layout cleanup';

const h: any = React.createElement;
let isUsed = false;
let problem = '';
const expect = (what: string, got: unknown, wanted: unknown) => {
  if (JSON.stringify(got) !== JSON.stringify(wanted) && problem === '') {
    problem = `${what} is ${JSON.stringify(got)}, not ${JSON.stringify(wanted)}`;
  }
};

interface State {
  readonly version: number;
  readonly container: 0 | 1;
  readonly mode: 'visible' | 'hidden' | 'removed';
  readonly fails: Place | null;
}
let state: State = {version: 1, container: 0, mode: 'visible', fails: null};
/** The versions whose ref, layout effect and passive effect have not been cleaned up. */
const live: Record<'ref' | 'layout' | 'passive', Array<number>> = {
  ref: [],
  layout: [],
  passive: [],
};
let node: any = null;
const root = createRoot();
const targets = [Host.createHostContainer(), Host.createHostContainer()];

const track = (kind: 'ref' | 'layout' | 'passive', {version, fails}: State) => {
  if (fails === kind) throw new Error('failure');
  live[kind].push(version);
  return () => {
    const index = live[kind].indexOf(version);
    if (index === -1) problem = `The ${kind} of ${version} is cleaned up twice`;
    live[kind].splice(index, 1);
    if (fails === `${kind} cleanup`) throw new Error('failure');
  };
};
const Child = ({state}: {state: State}) => {
  if (state.fails === 'render') throw new Error('failure');
  React.useLayoutEffect(() => track('layout', state), [state]);
  React.useEffect(() => track('passive', state), [state]);
  const attach = React.useCallback(
    (instance: unknown) => {
      // React calls a ref without a cleanup, such as one that threw, with null.
      if (instance === null) return;
      const detach = track('ref', state);
      node = instance;
      return () => {
        node = null;
        detach();
      };
    },
    [state],
  );
  return h('a', {ref: attach, value: state.version});
};
class Boundary extends React.Component {
  static getDerivedStateFromError = () => ({hasFailed: true});
  state = {hasFailed: false};
  render() {
    return this.state.hasFailed ? h('f') : (this as any).props.children;
  }
}
/** A new number brings the tree back after an error. */
let attempt = 0;
const go = (next: Partial<State>) => {
  state = {...state, fails: null, ...next, version: state.version + 1};
  const {mode, container} = state;
  const child = mode === 'removed' ? null : h(Child, {state});
  const activity = h(
    React.Activity,
    {mode: mode === 'hidden' ? 'hidden' : 'visible'},
    createPortal([child, h('b', {key: 'b'})], targets[container], null, 'portal' as any),
  );
  flushSync(() => root.render(h('p', null, h(Boundary, {key: attempt}, activity))));
  world.settle();
};
const steps: Readonly<Record<Change, () => Partial<State>>> = {
  update: () => ({mode: 'visible'}),
  move: () => ({mode: 'visible', container: state.container === 0 ? 1 : 0}),
  hide: () => ({mode: 'hidden'}),
  remove: () => ({mode: 'removed'}),
};

/** The nodes are in the container of the portal, and the ref and the effects are the last ones. */
const checkScreen = () => {
  const {version, mode, container} = state;
  const hidden = mode === 'hidden' ? '-' : '';
  const child = mode === 'removed' ? '' : `${hidden}<a ${version}></a>`;
  expect('The container', show(targets[container]), `${child}${hidden}<b></b>`);
  expect('The other container', show(targets[1 - container]), '');
  expect('The root', show(root.container), '<p></p>');
  const versions = mode === 'visible' ? [version] : [];
  expect('What runs', live, {ref: versions, layout: versions, passive: versions});
  const shown = mode === 'visible' ? targets[container].children[0] : null;
  if (node !== shown) problem = 'The ref has another node';
};

go({});
const isMounted = problem === '';

/** The tree before the first change is that of an update. */
export const changeInARow = (
  first: Exclude<Change, 'update'>,
  second: Change,
  third: Change,
  fourth: Change,
) => {
  if (isUsed) return;
  isUsed = true;
  checkScreen();
  for (const change of [first, second, third, fourth]) {
    go(steps[change]());
    checkScreen();
  }
  expect('The errors', root.errors.length, 0);
};

/** The error goes to the boundary around the portal, and nothing of the portal is left. */
export const fail = (place: Place, before: Exclude<Change, 'move'>, after: 'update' | 'move') => {
  if (isUsed) return;
  isUsed = true;
  go(steps[before]());
  go({mode: 'visible', fails: place});
  // A cleanup runs with the next change.
  if (place.endsWith('cleanup')) go({mode: 'removed'});
  expect(
    'The errors',
    root.errors.map(({kind}) => kind),
    ['caught'],
  );
  expect('The root', show(root.container), '<p><f></f></p>');
  expect('The containers', targets.map(show), ['', '']);
  expect('What runs', live, {ref: [], layout: [], passive: []});
  if (node !== null) problem = 'The ref has a node that has gone';
  attempt++;
  go(steps[after]());
  checkScreen();
  expect('The errors', root.errors.length, 1);
};

export const keepsThePortal = () => isMounted && problem === '';
