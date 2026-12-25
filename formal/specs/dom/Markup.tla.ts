// @heap 8000
// Hydration of what `renderToString` of React 19.3 makes of each tree. What the server sent for
// another tree must end as that tree too, with an error to tell it. Attributes are left out there:
// "React will not attempt to patch mismatched attribute values" (react.dev, `hydrateRoot`).
// @mutant react-dom-bindings/src/client/ReactDOMComponent.js :: domElement.textContent !== '' + children && => false &&
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: if (element.nodeName.toLowerCase() !== type.toLowerCase()) { => if (false) {
import {getProblem, law} from '../../src/dom-laws.ts';
import {act, createRoot, h, hydrateRoot, React, world} from '../../src/dom.ts';
import {check} from '../../src/World.ts';

/** All laws hold for all arguments. */
export const holds = () => getProblem() === '';

type Tree = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16;

const {Activity, Suspense} = React as any;
const text = (value: string, key?: string) => h('p', {key}, value);
const pool: ReadonlyArray<readonly [string, () => unknown]> = [
  ['<main></main>', () => h('main', null)],
  ['<main>a</main>', () => h('main', null, 'a')],
  ['<main>a<!-- -->b</main>', () => h('main', null, 'a', 'b')],
  ['<main>a<!-- -->1</main>', () => h('main', null, 'a', null, '', 1)],
  ['<main><p>a</p></main>', () => h('main', null, text('a'))],
  ['<main><p>a</p><p>b</p></main>', () => h('main', null, text('a'), text('b'))],
  ['<main>a<p>b</p>c</main>', () => h('main', null, 'a', text('b'), 'c')],
  ['<main><!--$-->a<!--/$--></main>', () => h('main', null, h(Suspense, null, 'a'))],
  [
    '<main><!--$--><p>a</p><!--/$-->b</main>',
    () => h('main', null, h(Suspense, null, text('a')), 'b'),
  ],
  [
    '<main><!--$--><!--$-->a<!--/$--><p>b</p><!--/$--></main>',
    () => h('main', null, h(Suspense, null, h(Suspense, null, 'a'), text('b'))),
  ],
  // The server failed in this one, and sent its fallback.
  [
    '<main><!--$!--><template></template><p>w</p><!--/$--><p>b</p></main>',
    () => h('main', null, h(Suspense, {fallback: text('w')}, text('c')), text('b')),
  ],
  [
    '<main><!--&--><p>a</p><!--/&--></main>',
    () => h('main', null, h(Activity, {mode: 'visible'}, text('a'))),
  ],
  ['<main><!--$--><!--/$--></main>', () => h('main', null, h(Suspense, null, null))],
  [
    '<main><textarea>a</textarea></main>',
    () => h('main', null, h('textarea', {defaultValue: 'a'})),
  ],
  [
    '<main><svg><title>a</title></svg></main>',
    () => h('main', null, h('svg', null, h('title', null, 'a'))),
  ],
  [
    '<main><select><option value="a">a</option><option value="b" selected="">b</option></select></main>',
    () =>
      h(
        'main',
        null,
        h(
          'select',
          {defaultValue: 'b'},
          h('option', {value: 'a'}, 'a'),
          h('option', {value: 'b'}, 'b'),
        ),
      ),
  ],
  ['<main><b>x</b>y</main>', () => h('main', {dangerouslySetInnerHTML: {__html: '<b>x</b>y'}})],
];
const onlyText = 1;
const failed = 10;
const activity = 11;
const raw = 16;

/** The elements and the texts of a node, without attributes, comments and the seams of texts. */
const describe = (node: any): string =>
  node.nodeType === 3
    ? node.data
    : node.nodeType === 8 || node.localName === 'template'
    ? ''
    : `<${node.localName}>${[...node.childNodes].map(describe).join('')}</>`;
const elementsOf = (node: any): Array<any> =>
  [...node.childNodes].flatMap(child =>
    child.nodeType === 1 ? [child, ...elementsOf(child)] : [],
  );
const renderFresh = (tree: Tree) => {
  const root = createRoot();
  act(() => root.render(pool[tree][1]()));
  world.settle();
  return describe(root.container);
};
const settle = () => {
  world.runMicrotasks();
  for (let steps = 0; world.runTask() || world.runTimer(); steps++)
    check(steps < 50, 'React never ends');
};

/** A tree takes the nodes of its own markup, and shows what a fresh render does. */
export const takesItsMarkup = (tree: Tree) =>
  law(() => {
    const root = hydrateRoot(pool[tree][0], pool[tree][1]());
    const before = elementsOf(root.container);
    settle();
    check(describe(root.container) === renderFresh(tree), describe(root.container));
    if (tree === failed) {
      check(root.errors.length === 1, 'the failure of the server is not told once');
      return;
    }
    check(root.errors.length === 0, String(root.errors[0]?.error));
    const after = elementsOf(root.container);
    check(
      before.length === after.length && before.every((node, index) => node === after[index]),
      'other nodes',
    );
  });

/** Whatever the server sent, the page is that of the client in the end. */
export const correctsTheMarkup = (server: Tree, tree: Tree) =>
  law(() => {
    // React doesn't compare `dangerouslySetInnerHTML`.
    if (tree === raw) return;
    // React never ends: https://github.com/react/react/pull/38604
    if (tree === activity && server !== activity) return;
    const root = hydrateRoot(pool[server][0], pool[tree][1]());
    const before = describe(root.container);
    // repros/undecided/dom-hydration-keeps-elements-in-text.ts
    if (tree === onlyText && root.container.textContent === 'a' && server !== tree) return;
    settle();
    const after = describe(root.container);
    check(after === renderFresh(tree), after);
    check(before === after || root.errors.length > 0, 'no error');
    // Updates after the hydration do the same as after a render.
    act(() => root.render(pool[server][1]()));
    settle();
    check(describe(root.container) === renderFresh(server), describe(root.container));
  });
