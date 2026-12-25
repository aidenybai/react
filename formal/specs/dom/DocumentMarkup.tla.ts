// Hydration of a whole document, whose <head> has what components put there, as `renderToString` of
// React 19.3 writes it, and a tag of an extension of the browser before or after it.
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: type !== 'link' || node.getAttribute('rel') !== 'stylesheet' => false
import {getProblem, law} from '../../src/dom-laws.ts';
import {act, document, h, hydrateRoot, show, world} from '../../src/dom.ts';
import {check} from '../../src/World.ts';

/** All laws hold for all arguments. */
export const holds = () => getProblem() === '';

/** Bits for each of `tags`. */
type Some = 0 | 1 | 2 | 4 | 8 | 16 | 32 | 63 | 3 | 12 | 48 | 21 | 42;
type Extra = 'none' | 'before' | 'after';

const {head, body} = document;
/** The markup, the element, a selector, and whether it goes with its component. */
const tags: ReadonlyArray<readonly [string, unknown, string, boolean]> = [
  ['<title>a</title>', h('title', {key: 0}, 'a'), 'title', true],
  ['<meta name="m" content="a">', h('meta', {key: 1, name: 'm', content: 'a'}), 'meta', true],
  [
    '<link rel="icon" href="/i">',
    h('link', {key: 2, rel: 'icon', href: '/i'}),
    'link[rel="icon"]',
    true,
  ],
  [
    '<link rel="stylesheet" href="/a.css" data-precedence="low">',
    h('link', {key: 3, rel: 'stylesheet', href: '/a.css', precedence: 'low'}),
    'link[rel="stylesheet"][href="/a.css"]',
    false,
  ],
  [
    '<style data-precedence="low" data-href="b">p{}</style>',
    h('style', {key: 4, href: 'b', precedence: 'low'}, 'p{}'),
    'style',
    false,
  ],
  [
    '<script src="/a.js" async=""></script>',
    h('script', {key: 5, src: '/a.js', async: true}),
    'script',
    false,
  ],
];
const has = (some: Some, index: number) => ((some >> index) & 1) === 1;
const App = ({some}: {some: Some}) =>
  h(
    'html',
    null,
    h('head', null, h('meta', {charSet: 'utf-8', itemProp: 'own'})),
    h(
      'body',
      null,
      h('p', null, 'text'),
      tags.filter((_, index) => has(some, index)).map(tag => tag[1]),
    ),
  );
const settle = () => {
  world.runMicrotasks();
  for (let steps = 0; world.runTask() || world.runTimer(); steps++)
    check(steps < 50, 'React never ends');
};
const count = (selector: string): number =>
  document.querySelectorAll(selector).filter((node: any) => !node.hasAttribute('itemprop')).length;

export const takesTheHead = (some: Some, next: Some, extra: Extra) =>
  law(() => {
    const markup = tags
      .filter((_, index) => has(some, index))
      .map(tag => tag[0])
      .join('');
    const foreign = '<link rel="extension" href="/x">';
    head.innerHTML = `${
      extra === 'before' ? foreign : ''
    }<meta charset="utf-8" itemprop="own">${markup}${extra === 'after' ? foreign : ''}`;
    body.innerHTML = '<p>text</p>';
    const before = [...head.childNodes, ...body.childNodes];
    const root = hydrateRoot(null, h(App, {some}), document);
    settle();
    check(root.errors.length === 0, String(root.errors[0]?.error));
    const after = [...head.childNodes, ...body.childNodes];
    check(before.length === after.length && before.every(node => after.includes(node)), show(head));

    act(() => root.render(h(App, {some: next})));
    settle();
    tags.forEach(([, , selector, isOwned], index) => {
      const actual = count(selector);
      if (has(next, index)) check(actual === 1, `${selector} ${show(head)}`);
      else if (isOwned || !has(some, index)) check(actual === 0, `${selector} ${show(head)}`);
      else check(actual <= 1, `${selector} ${show(head)}`);
    });
    check(
      document.querySelectorAll('link[rel="extension"]').length === (extra === 'none' ? 0 : 1),
      'the extra tag',
    );
    check(show(body) === '<body><p>text</p></body>', show(body));
    act(() => root.unmount());
    settle();
  });
