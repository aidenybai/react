// @mutant react-reconciler/src/ReactFiberCommitViewTransitions.js :: hasInstanceChanged(previousMeasurement, nextMeasurement) => false
import {createRoot, flushSync, Host, React, world, type HostNode} from '../../src/commit-stable.ts';

/**
 * Which `<ViewTransition>`s hear of a transition when several are next to each other or inside each
 * other. The browser of the host measures the index of a node and the number of its children.
 */
type List = '' | 'x' | 'xy' | 'xyz' | 'zyx' | 'zXy';
/** `o` is around `i`. A capital letter is the same boundary with other content. */
type Nest = '' | 'o' | 'oi' | 'oI' | 'Oi';
type Happening = 'enter' | 'exit' | 'share' | 'update';

const h = React.createElement;
let isUsed = false;
let problem = '';
let heard: ReadonlyArray<string> = [];
const report = (name: string, type: Happening) => () => {
  heard = [...heard, `${name} ${type}`];
};
const boundary = (letter: string, children: unknown) => {
  const name = letter.toLowerCase();
  const events = {
    onEnter: report(name, 'enter'),
    onExit: report(name, 'exit'),
    onShare: report(name, 'share'),
    onUpdate: report(name, 'update'),
  };
  return h(React.ViewTransition, {key: name, name, ...events}, h('i', {value: letter}, children));
};
const toList = (list: List) => [...list].map(letter => boundary(letter, null));
const toNest = ([outer, inner]: Nest | string) =>
  outer === undefined ? null : boundary(outer, inner === undefined ? null : boundary(inner, null));

const getNodes = (node: HostNode): Array<HostNode> => [node, ...node.children.flatMap(getNodes)];
const change = (
  before: unknown,
  after: unknown,
  wanted: ReadonlyArray<string>,
  optional: ReadonlyArray<string> = [],
) => {
  if (isUsed) return;
  isUsed = true;
  const root = createRoot();
  flushSync(() => root.render(h('p', null, before)));
  world.settle();
  heard = [];
  // The browser takes the pictures after `startViewTransition` has returned.
  Host.host.animates = true;
  world.event(() => React.startTransition(() => root.render(h('p', null, after))));
  world.settle();
  while (Host.host.transition !== null) world.event(() => Host.stepTransition());
  world.settle();
  const required = heard.filter(event => !optional.includes(event));
  if (required.sort().join() !== [...wanted].sort().join()) {
    problem = `The boundaries hear ${heard.join()}, not ${wanted.join()}`;
  }
  if (getNodes(root.container).some(node => node.transitionName !== undefined)) {
    problem = 'A name stays after the transition';
  }
};

/**
 * A boundary hears of an update when its content or its place in the list has changed. If two
 * boundaries change their order, React is free to choose which nodes it moves, so one that ends where
 * it was may hear of it too.
 */
export const changeList = (before: List, after: List) => {
  const find = (list: List, name: string) => {
    const index = [...list.toLowerCase()].indexOf(name);
    return index === -1 ? null : `${index} ${list[index]}`;
  };
  const wanted = ['x', 'y', 'z'].flatMap(name => {
    const [old, next] = [find(before, name), find(after, name)];
    if (old === next) return [];
    return `${name} ${old === null ? 'enter' : next === null ? 'exit' : 'update'}`;
  });
  const getOrder = (list: List, other: List) =>
    [...list.toLowerCase()].filter(name => other.toLowerCase().includes(name)).join('');
  const isReordered = getOrder(before, after) !== getOrder(after, before);
  const optional = ['x', 'y', 'z'].flatMap(name =>
    isReordered && find(before, name) === find(after, name) ? `${name} update` : [],
  );
  change(toList(before), toList(after), wanted, optional);
};

/**
 * Only the outermost boundary enters or exits. An update belongs to the innermost boundary around
 * what has changed, and a child that comes or goes changes the boundary around it.
 */
export const changeNest = (before: Nest, after: Nest) => {
  const wanted: Array<string> = [];
  if (before === '' || after === '') {
    if (before !== after) wanted.push(before === '' ? 'o enter' : 'o exit');
  } else {
    const isInnerNew = before.length < after.length;
    if (before.length !== after.length) wanted.push(isInnerNew ? 'i enter' : 'i exit');
    else if (before[1] !== after[1]) wanted.push('i update');
    if (before[0] !== after[0] || before.length !== after.length) wanted.push('o update');
  }
  change(toNest(before), toNest(after), wanted);
};

export const hearsWhatHappens = () => problem === '';
