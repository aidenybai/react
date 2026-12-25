// Which <ViewTransition> calls what, for all changes between 17 pages on host/ViewTransition.js, after
// https://react.dev/reference/react/ViewTransition. a, b, n, s, t and u are boundaries. n has the
// boundary m in it, s and t have one name and are inside of a section, and u is in a <Suspense>.
// 1, 2 and 3 are contents.
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: viewTransitionName == null || typeof viewTransitionName === 'boolean' => false
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: oldRect.y !== newRect.y || => void 0 ||
import {getProblem, law} from '../../src/dom-laws.ts';
import {act, createRoot, h, page, React, show, world} from '../../src/dom-view-transition.ts';

const pages = [
  '',
  'x',
  'a1',
  'a2',
  'a3',
  'a1 b',
  'b a1',
  'x a1',
  'n1',
  'n2',
  'x n1',
  's a1',
  'a1 t',
  't',
  'u',
  'u1',
  'a1 u2',
];

let calls: Array<string> = [];
const boundary = (key: string, ...children: Array<unknown>) => {
  const tell = (kind: string) => () => {
    calls.push(kind + key);
    return () => {
      calls.push(`end ${kind + key}`);
    };
  };
  const props = {
    key,
    name: key === 's' || key === 't' ? 'hero' : undefined,
    onEnter: tell('+'),
    onExit: tell('-'),
    onUpdate: tell('~'),
    onShare: tell('='),
  };
  return h((React as any).ViewTransition, props, h('div', null, ...children));
};
const line = (text: string) => h('p', {key: text}, text);
const getItem = (item: string) => {
  const [name, content] = [item[0]!, item[1]];
  if (name === 'x') return line('x');
  if (name === 's' || name === 't') return h('section', {key: name}, boundary(name, line(name)));
  if (name === 'u') {
    const inner = content === undefined ? null : boundary('u', line(content));
    return h(React.Suspense, {key: 'u'}, h(Effect, {key: 0}), inner);
  }
  if (name === 'n') return boundary('n', line('n'), boundary('m', line(content!)));
  if (content === '3') return boundary(name, line('1'), line('3'));
  return boundary(name, line(content ?? name));
};
/** With an effect, since without one names stay: repros/bugs/dom-view-transition-name-stays-in-suspense.ts. */
const Effect = () => {
  React.useEffect(() => {});
  return null;
};
const getItems = (text: string) => text.split(' ').filter(item => item !== '');
const getElement = (text: string) => h('main', null, getItems(text).map(getItem));

/** Where an item is, in lines, and how many it has. */
const getPlace = (items: ReadonlyArray<string>, name: string) => {
  const getHeight = (item: string) => (item === 'u' ? 0 : item === 'a3' || item[0] === 'n' ? 2 : 1);
  const index = items.findIndex(item => item[0] === name);
  const before = items.slice(0, index).reduce((sum, item) => sum + getHeight(item), 0);
  return `${before} ${getHeight(items[index]!)}`;
};
const getExpected = (from: ReadonlyArray<string>, to: ReadonlyArray<string>) => {
  const expected: Array<string> = [];
  const find = (items: ReadonlyArray<string>, name: string) => items.find(item => item[0] === name);
  for (const name of ['a', 'b', 'n']) {
    const old = find(from, name);
    const next = find(to, name);
    if (old === undefined && next === undefined) continue;
    if (old === undefined) expected.push(`+${name}`);
    else if (next === undefined) expected.push(`-${name}`);
    else {
      const isMoved = getPlace(from, name) !== getPlace(to, name);
      // Content that changes in an inner boundary is an update of that one alone.
      if (isMoved || (name !== 'n' && old !== next)) expected.push(`~${name}`);
      if (name === 'n' && (isMoved || old !== next)) expected.push('~m');
    }
  }
  // The <Suspense> stays when both pages have it. Its boundary enters and exits also with it.
  const [old, next] = [find(from, 'u'), find(to, 'u')].map(item => item?.[1]);
  if (old === undefined && next !== undefined) expected.push('+u');
  if (old !== undefined && next === undefined) expected.push('-u');
  if (old !== undefined && next !== undefined)
    if (old !== next || getPlace(from, 'u') !== getPlace(to, 'u')) expected.push('~u');
  // The section is what comes and goes, so its boundary doesn't enter or exit.
  if (find(from, 's') !== undefined && find(to, 't') !== undefined) expected.push('=s');
  if (find(from, 't') !== undefined && find(to, 's') !== undefined) expected.push('=t');
  for (const name of ['s', 't'])
    if (
      find(from, name) !== undefined &&
      find(to, name) !== undefined &&
      getPlace(from, name) !== getPlace(to, name)
    )
      expected.push(`~${name}`);
  return expected.sort().join();
};

const changes = (from: string, to: string) => {
  const fail = (text: string) => {
    throw new Error(`${from} to ${to}: ${text}`);
  };
  const root = createRoot();
  act(() => root.render(getElement(from)));
  world.settle();
  calls = [];
  world.event(() => React.startTransition(() => root.render(getElement(to))));
  world.settle();
  if (calls.length > 0) fail(`${calls} before the picture`);
  world.event(page.capture);
  world.settle();
  const told = calls.sort().join();
  const expected = getExpected(getItems(from), getItems(to));
  if (told !== expected) fail(`${told}, not ${expected}`);
  calls = [];
  world.event(page.finish);
  world.settle();
  if (calls.sort().join() !== expected.replace(/[^,]+/g, 'end $&')) fail(`the end was ${calls}`);
  if (page.duplicates.length > 0) fail(`two of ${page.duplicates}`);
  const other = createRoot();
  act(() => other.render(getElement(to)));
  world.settle();
  if (show(root.container) !== show(other.container)) fail(`left ${show(root.container)}`);
  act(() => root.unmount());
  act(() => other.unmount());
  world.settle();
};

export const tellsTheRightOnes = () =>
  law(() => {
    for (const from of pages) for (const to of pages) changes(from, to);
  });
export const holds = () => getProblem() === '';
