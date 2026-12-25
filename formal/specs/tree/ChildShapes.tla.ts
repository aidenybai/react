// @mutant react-reconciler/src/ReactChildFiber.js :: newChild.key === null && => true &&
// @mutant react-reconciler/src/ReactPortal.js :: containerInfo, => containerInfo: null,
import {
  createRoot,
  flushSync,
  React,
  show,
  world,
  type HostNode,
} from '../../src/treeExperimental.ts';
import {check} from '../../src/World.ts';
import {createPortal} from '../../.source/tree-experimental/packages/react-reconciler/src/ReactPortal.js';

/**
 * The single child of a component, in all the shapes that a node can have, and
 * each of them becomes every other one. An item in it keeps its state exactly
 * when the way to it stays the same: its key or index, its type, and the lists,
 * portals and fragments with a key around it.
 */
type Shape =
  | 'null'
  | 'true'
  | 'text'
  | 'bigint'
  | 'item'
  | 'item k'
  | 'other'
  | 'fragment'
  | 'fragment k'
  | 'array'
  | 'array k'
  | 'nested'
  | 'set'
  | 'async'
  | 'lazy'
  | 'promise'
  | 'context'
  | 'portal'
  | 'portal other';

const {createElement} = React;
const Item = ({value}: {value: string}) => createElement('item', {value});
const Other = ({value}: {value: string}) => createElement('item', {value});
const Context = React.createContext(null as any);
const root = createRoot();
/** The two nodes that a portal can show its children in. */
const targets: ReadonlyArray<HostNode> = [createRoot().container, createRoot().container];

/** A promise that React sees as settled, as frameworks give it. */
const settled = <A>(value: A) => ({
  status: 'fulfilled',
  value,
  then: (done: (value: A) => void) => done(value),
});

const make = (shape: Shape, value: string): any => {
  const item = createElement(Item, {value});
  switch (shape) {
    case 'null':
      return null;
    case 'true':
      return true;
    case 'text':
      return value;
    case 'bigint':
      return 7n;
    case 'item':
      return item;
    case 'item k':
      return createElement(Item, {key: 'k', value});
    case 'other':
      return createElement(Other, {value});
    case 'fragment':
      return createElement(React.Fragment, null, item);
    case 'fragment k':
      return createElement(React.Fragment, {key: 'k'}, item);
    case 'array':
      return [item];
    case 'array k':
      return [createElement(Item, {key: 'k', value})];
    case 'nested':
      return [[item]];
    case 'set':
      return new Set([item]);
    case 'async':
      return {
        [Symbol.asyncIterator]: () => {
          const steps = [
            settled({done: false, value: item}),
            settled({done: true, value: undefined}),
          ];
          return {next: () => steps.shift()};
        },
      };
    case 'lazy':
      return React.lazy(() => settled({default: item}) as any);
    case 'promise':
      return settled(item);
    case 'context':
      return Context;
    case 'portal':
      return createPortal(item, targets[0], null, null);
    case 'portal other':
      return createPortal(item, targets[1], null, null);
  }
};

/** The way to the item of a shape, or what it shows without one. */
const getWay = (shape: Shape): {way: string} | {text: string} => {
  switch (shape) {
    case 'null':
    case 'true':
      return {text: ''};
    case 'text':
      return {text: '[value]'};
    case 'bigint':
      return {text: '[7]'};
    case 'item k':
    case 'array k':
      return {way: 'k Item'};
    case 'other':
      return {way: '0 Other'};
    case 'fragment k':
      return {way: 'k fragment 0 Item'};
    case 'nested':
      return {way: '0 list 0 Item'};
    case 'portal':
    case 'portal other':
      return {way: `0 ${shape} 0 Item`};
    default:
      return {way: '0 Item'};
  }
};

const Parent = ({child, value}: {child: Shape; value: string}) => {
  const node = React.useMemo(() => make(child, value), [child, value]);
  return createElement(Context.Provider, {value: createElement(Item, {value})}, node);
};

let before: Shape | null = null;
let node: HostNode | undefined;
let isDone = false;

const render = (child: Shape, value: string) => {
  flushSync(() => root.render(createElement(Parent, {child, value})));
  world.settle();
  const expected = getWay(child);
  const [text, first, second] = [root.container, ...targets].map(show);
  const shown =
    'text' in expected ? expected.text.replace('value', value) : `<item ${value}></item>`;
  check(text === (child.startsWith('portal') ? '' : shown), `${child} shows ${text}`);
  check(first === (child === 'portal' ? shown : ''), `${child} shows ${first} in the first portal`);
  check(
    second === (child === 'portal other' ? shown : ''),
    `${child} shows ${second} in the other`,
  );
  return [root.container, ...targets]
    .flatMap(container => container.children)
    .find(({type}) => type === 'item');
};

export const turn = (child: Shape) => {
  if (isDone) return;
  if (before === null) {
    node = render(child, 'x');
    before = child;
    return;
  }
  const next = render(child, 'y');
  const [from, to] = [getWay(before), getWay(child)];
  const keepsState = 'way' in from && 'way' in to && from.way === to.way;
  check(
    next === undefined || (next === node) === keepsState,
    `${before} to ${child} ${keepsState ? 'loses' : 'keeps'} the state`,
  );
  isDone = true;
};

export const nothingIsLeft = () => world.idle;
