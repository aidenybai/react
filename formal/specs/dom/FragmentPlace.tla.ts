// Where a fragment ref is, after https://react.dev/reference/react/Fragment: `getClientRects`,
// `compareDocumentPosition` and `scrollIntoView`, for all lists of up to 2 of 6 kinds of children and
// for each kind of sibling. A window of 3 lines shows a page of about 20, on host/ViewTransition.js.
// Left out: an empty fragment next to its own parent (known: https://github.com/react/react/pull/37821)
// and repros/undecided/dom-fragment-scroll-to-bottom-ignores-parent.ts. A position after an update is known
// to be wrong, see repros/bugs/commit-fragment-position-flips.ts, so it is read before one.
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: ? window.scrollY + rect.top => ? rect.top
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: rects.push.apply(rects, range.getClientRects()); => void 0;
// @mutant shared/ReactDOMFragmentRefShared.js :: nextSiblingResult === 0 || => false ||
import {getProblem, law} from '../../src/dom-laws.ts';
import {
  createRoot,
  document,
  flushSync,
  h,
  React,
  window as page,
  world,
} from '../../src/dom-view-transition.ts';

const window: any = page;
const line = (id: string) => h('p', {id, key: id}, id);
/** Each has its element, the lines of its nodes on the first level, and the ids in it. */
const kinds: Record<string, readonly [(id: string) => any, ReadonlyArray<number>, number]> = {
  text: [id => `${id}1`, [1], 0],
  line: [id => line(`${id}1`), [1], 1],
  two: [id => [line(`${id}1`), line(`${id}2`)], [1, 1], 2],
  deep: [id => h('div', null, line(`${id}1`), line(`${id}2`)), [2], 2],
  hidden: [id => h(React.Activity, {mode: 'hidden'}, line(`${id}0`)), [], 0],
  shown: [id => h(React.Activity, {mode: 'visible'}, line(`${id}1`)), [1], 1],
};
const names = Object.keys(kinds);
const lists = [[], ...names.map(a => [a]), ...names.flatMap(a => names.map(b => [a, b]))];
/** What is next to the fragment: an element, a text, or nothing. */
type Sibling = 'p' | 'text' | '';
const siblings: ReadonlyArray<readonly [Sibling, Sibling]> = [
  ['p', 'p'],
  ['text', 'p'],
  ['p', 'text'],
  ['p', ''],
  ['', 'text'],
  ['', ''],
];

const view = 3;
const far = 8;
const spread = (id: string) =>
  h(
    'div',
    {id},
    [...Array(far).keys()].map(index => line(`${id}${index}`)),
  );

/** Two texts in a row would be one line in a browser, and are two in the layout of the host. */
const hasTextsInARow = (list: ReadonlyArray<string>) =>
  list
    .filter(name => name !== 'hidden')
    .some((name, index, shown) => name === 'text' && shown[index + 1] === 'text');

const checks = (list: ReadonlyArray<string>, [before, after]: readonly [Sibling, Sibling]) => {
  const fail = (what: string, found: unknown, expected: unknown) => {
    throw new Error(
      `${what} of ${list} between "${before}" and "${after}": ${found}, not ${expected}`,
    );
  };
  const ref: {current: any} = {current: null};
  const root = createRoot();
  const show = (sibling: Sibling, id: string) =>
    sibling === '' ? null : sibling === 'p' ? line(id) : id;
  const items = list.map((name, index) =>
    h(React.Fragment, {key: index}, kinds[name]![0]('abc'[index]!)),
  );
  const fragment = h(React.Fragment, {ref}, items);
  const parent = h('div', {id: 'parent'}, show(before, 'before'), fragment, show(after, 'after'));
  flushSync(() => root.render(h('main', null, spread('top'), parent, spread('end'))));
  const instance = ref.current;

  const {
    DOCUMENT_POSITION_CONTAINED_BY: INSIDE,
    DOCUMENT_POSITION_CONTAINS: AROUND,
    DOCUMENT_POSITION_DISCONNECTED: AWAY,
    DOCUMENT_POSITION_FOLLOWING: AFTER,
    DOCUMENT_POSITION_PRECEDING: BEFORE,
    DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC: EMPTY,
  } = Node;
  const find = (id: string) =>
    [...root.container.querySelectorAll('p, div')].find(
      (node: any) => node.getAttribute('id') === id,
    );
  const main = root.container.firstChild;
  const isEmpty = list.every(name => name === 'hidden');
  const nodes: Array<readonly [string, any, number]> = [
    ['document', document, AROUND | BEFORE],
    ['body', document.body, AROUND | BEFORE],
    ['container', root.container, AROUND | BEFORE],
    ['main', main, AROUND | BEFORE],
    ['top', find('top'), BEFORE],
    ['top0', find('top0'), BEFORE],
    ['end', find('end'), AFTER],
    ['end0', find('end0'), AFTER],
  ];
  if (!isEmpty) nodes.push(['parent', find('parent'), AROUND | BEFORE]);
  if (before === 'p') nodes.push(['before', find('before'), BEFORE]);
  if (after === 'p') nodes.push(['after', find('after'), AFTER]);
  list.forEach((name, index) => {
    for (let item = 1; item <= kinds[name]![2]; item++) {
      const id = `${'abc'[index]}${item}`;
      nodes.push([id, find(id), INSIDE]);
      if (name === 'deep') nodes.push([`around ${id}`, find(id).parentNode, INSIDE]);
    }
  });
  for (const [name, node, position] of nodes) {
    const result = instance.compareDocumentPosition(node);
    const expected = isEmpty ? position | EMPTY : position;
    if (result !== expected) fail(`compareDocumentPosition(${name})`, result, expected);
  }
  if ((instance.compareDocumentPosition(document.createElement('p')) & AWAY) === 0)
    fail('compareDocumentPosition(new node)', 'connected', 'disconnected');
  // Now what is hidden renders too, which is an update.
  world.settle();

  const heights = list.flatMap(name => kinds[name]![1]);
  const first = far + (before === '' ? 0 : 1);
  const last = first + heights.reduce((sum, height) => sum + height, 0);
  window.scrollTo(0, 0);
  let at = first;
  const rects = heights.map(height => `${at * 10} ${((at += height), height * 10)}`).join();
  const found = instance
    .getClientRects()
    .map((rect: any) => `${rect.top} ${rect.height}`)
    .join();
  if (found !== rects) fail('getClientRects', found, rects);

  const total = far * 2 + last - first + (before === '' ? 0 : 1) + (after === '' ? 0 : 1);
  const toTop = (row: number) => row;
  const toBottom = (row: number) => row - view;
  for (const start of [0, total - view])
    for (const alignToTop of [undefined, true, false]) {
      if (alignToTop === false && last === first && before === '' && after === '') continue;
      window.scrollTo(0, start * 10);
      instance.scrollIntoView(alignToTop);
      let expected: number;
      if (last > first) expected = alignToTop === false ? toBottom(last) : toTop(first);
      // Without children the one after it, the one before it, or the parent, and for the bottom the
      // one before it first.
      else if (alignToTop !== false)
        expected = toTop(after !== '' || before === '' ? first : first - 1);
      else expected = toBottom(before !== '' ? first : first + 1);
      if (window.scrollY !== expected * 10)
        fail(`scrollIntoView(${alignToTop}) from ${start}`, window.scrollY / 10, expected);
    }
  window.scrollTo(0, 0);

  root.unmount();
  world.settle();
};

export const isWhereItsChildrenAre = () =>
  law(() => {
    window.innerHeight = view * 10;
    for (const list of lists)
      for (const pair of list.length === 2 ? siblings.slice(0, 1) : siblings)
        if (!hasTextsInARow([pair[0], ...list, pair[1]])) checks(list, pair);
  });
export const holds = () => getProblem() === '';
