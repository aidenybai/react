// @mutant react-reconciler/src/ReactFiberCommitViewTransitions.js :: restoreViewTransitionName(instance, child.memoizedProps); => void 0;
// @mutant react-reconciler/src/ReactFiberCommitViewTransitions.js :: scheduleViewTransitionEvent(deletion, props.onShare); => void 0;
// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: performWorkOnRootViaSchedulerTask.bind(null, root), => () => null,
import {createRoot, flushSync, Host, React, world, type HostNode} from '../../src/commit-stable.ts';

/**
 * Two places that show the `<ViewTransition>`s `x` and `y`, or nothing. A capital letter is the same
 * boundary with other content, and `y` has two elements. The browser of the host takes its time:
 * each `step` runs the next callback of `document.startViewTransition`.
 */
type Place = '' | 'x' | 'X' | 'y';
type Happening = 'enter' | 'exit' | 'share' | 'update';
type Tree = readonly [Place, Place];
const boundaries = ['x', 'y'] as const;

const limit = 3;
/** The places of each version of the app. */
let versions: ReadonlyArray<Tree> = [['', '']];
/** The version that React has rendered last. */
let rendered = 1;
/** The versions of the last view transition. */
let from = 1;
let target = 1;
/** What the boundaries have heard since the last view transition started. */
let heard: Readonly<Record<'x' | 'y', Happening | 'none'>> = {x: 'none', y: 'none'};
/** The cleanups of events that have not run. */
let open = 0;
let problem = '';

const report = (name: 'x' | 'y', type: Happening) => () => {
  if (heard[name] !== 'none') problem = `${name} hears ${type} after ${heard[name]}`;
  heard = {...heard, [name]: type};
  open++;
  return () => {
    open--;
  };
};
const Boundary = ({content}: {content: Place}) => {
  const name = content.toLowerCase() as 'x' | 'y';
  const element = (type: string) => React.createElement(type, {key: type, value: content});
  return React.createElement(
    React.ViewTransition,
    {
      name,
      onEnter: report(name, 'enter'),
      onExit: report(name, 'exit'),
      onShare: report(name, 'share'),
      onUpdate: report(name, 'update'),
    },
    name === 'y' ? [element('i'), element('b')] : element('i'),
  );
};
const App = ({version}: {version: number}) => {
  rendered = version;
  return versions[version - 1].map((content, key) =>
    React.createElement(
      'p',
      {key, value: version},
      content === '' ? null : React.createElement(Boundary, {key: content.toLowerCase(), content}),
    ),
  );
};

const root = createRoot();
const read = (): Array<Place> =>
  root.container.children.map(place => (place.children[0]?.value ?? '') as Place);
/** The version on the screen. */
const getShown = (): number => Number(root.container.children[0].value);
const getNodes = (node: HostNode): Array<HostNode> => [node, ...node.children.flatMap(getNodes)];
const getNames = (): Array<string> =>
  getNodes(root.container).flatMap(node => node.transitionName ?? []);
const render = () => root.render(React.createElement(App, {version: versions.length}));

flushSync(render);
world.settle();

Host.host.onStart = () => {
  heard = {x: 'none', y: 'none'};
  from = getShown();
  target = rendered;
};
Host.host.animates = true;
// `release` does it.
Host.host.releases = false;

export const update = (first: Place, second: '' | 'x' | 'y', priority: 'transition' | 'sync') => {
  if (versions.length === limit) return;
  // An urgent update matters while a view transition runs, which it interrupts.
  if (priority === 'sync' && Host.host.transition === null) return;
  if (first !== '' && first.toLowerCase() === second.toLowerCase()) return;
  // The last version has fewer choices, which keeps the states few.
  if (versions.length === 2 && second === 'y') return;
  versions = [...versions, [first, second]];
  world.event(() => (priority === 'sync' ? flushSync(render) : React.startTransition(render)));
};

/** @fair */
export const run = () => {
  world.runTask();
};

/** @fair */
export const step = () => {
  if (Host.host.transition !== null) world.event(() => Host.stepTransition());
};

/**
 * `finished` of the browser's transition lets the next commit go on.
 * @fair
 */
export const release = () => {
  if (Host.host.transition === null) world.event(() => Host.flushSuspendedCommits());
};

export const namesAreUnique = () => {
  const names = getNames();
  return new Set(names).size === names.length;
};

export const hearsOneThing = () => problem === '';

export const showsTheVersion = () => read().join() === versions[getShown() - 1].join();

const isDone = () => world.idle && Host.host.transition === null;

export const cleansUpEvents = () =>
  !isDone() || open <= boundaries.filter(name => heard[name] !== 'none').length;

/**
 * The work ends, and what the app asked for last stays.
 * @eventuallyAlways
 */
export const finishes = () => isDone() && getShown() === versions.length;

const phases = ['idle', 'playing', 'new', 'old'] as const;
// The model has longer names, since tla-ts mixes up those of one letter in a `.cfg`:
// repros/gaps/isomorphic-one-letter.tla.ts.
const toTree = (places: Tree) => {
  const find = (name: string) => {
    const index = places.findIndex(content => content.toLowerCase() === name);
    return {at: index + 1, look: places[index] === 'X' ? 1 : 0};
  };
  return {'<x>': find('x'), '<y>': find('y')};
};
const blank = toTree(['', '']);

/** @refines ./ViewTransitions.tla */
export const refinesViewTransitions = () => ({
  trees: [0, 1, 2].map(index => (index < versions.length ? toTree(versions[index]) : blank)),
  last: versions.length,
  shown: getShown(),
  phase: phases[Host.host.transition?.steps.length ?? 0],
  from,
  target,
  // A boundary with two elements has a second name for the other one.
  named: new Set(getNames().map(name => `<${name[0]}>`)),
  heard: {'<x>': heard.x, '<y>': heard.y},
});
