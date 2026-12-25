// renderToString and renderToStaticMarkup: one synchronous pass, for each shape of a small tree.
// @mutant react-dom-bindings/src/server/ReactFizzConfigDOMLegacy.js :: return pushTextInstanceImpl(target, text, renderState, textEmbedded); => return pushTextInstanceImpl(target, text, renderState, false);
// @mutant react-dom/src/server/ReactDOMLegacyServerImpl.js :: if (didFatal && fatalError !== abortReason) { => if (false) {
import {check} from '../../src/World.ts';
import {isFirst} from './Law.ts';
import * as React from '../../.source/fizz-legacy/packages/react/index.js';
import {
  renderToStaticMarkup,
  renderToString,
} from '../../.source/fizz-legacy/packages/react-dom/src/server/ReactDOMLegacyServerNode.js';
import {Browser} from './Browser.ts';

const {createContext, createElement, Suspense, use, useId}: any = React;
const h = createElement;

type Shape = 'text' | 'empty' | 'waits' | 'throws' | 'nested' | 'context';

const never = {then: () => {}};
const Wait = () => use(never);
const Throw = () => {
  throw new Error('broken');
};
const Context = createContext('default');
const Read = () => use(Context);
/** Renders another document in the middle of its own, as some libraries do. */
const Nested = () => {
  const html = renderToString(h(Context, {value: 'inside'}, h(Read)));
  return h('b', {title: html}, h(Read));
};

const element = (shape: Shape): any => {
  if (shape === 'text') return 'text';
  if (shape === 'empty') return '';
  if (shape === 'waits') return h(Wait);
  if (shape === 'throws') return h(Throw);
  if (shape === 'nested') return h(Nested);
  return h(Context, {value: 'value'}, h(Read));
};
/** What a visitor sees of it, without the tags. */
const text = (shape: Shape): string =>
  ({text: 'text', empty: '', nested: 'outside', context: 'value', waits: '', throws: ''}[shape]);
const isBroken = (shape: Shape): boolean => shape === 'waits' || shape === 'throws';

const attempt = (render: () => string): string => {
  try {
    return render();
  } catch (error: any) {
    return `threw ${error.message.slice(0, 21)}`;
  }
};
const page = (...children: Array<any>): any =>
  h(Context, {value: 'outside'}, h('p', null, ...children));
const visible = (html: string): string => {
  const browser = new Browser(html);
  check(browser.problems.length === 0 && !browser.unclosed, 'the elements are not closed well');
  return browser.document.text;
};

/** "If a component suspends, renderToString immediately sends its fallback as HTML." */
export const boundariesShowTheirFallback = (first: Shape, second: Shape) => {
  if (!isFirst()) return;
  const tree = page(
    h(Suspense, {fallback: '(1)'}, element(first)),
    h(Suspense, {fallback: '(2)'}, 'a', element(second)),
    'end',
  );
  const html = renderToString(tree);
  const wanted =
    (isBroken(first) ? '(1)' : text(first)) + (isBroken(second) ? '(2)' : `a${text(second)}`);
  check(visible(html) === `${wanted}end`, 'the text of the document');
  // What hydration needs, and nothing that comes later.
  check(
    html.split('<!--$!-->').length - 1 === Number(isBroken(first)) + Number(isBroken(second)),
    'boundaries that are left to the client',
  );
  check(!html.includes('<!--$?-->') && !html.includes('<script'), 'a document that is not done');
  const markup = renderToStaticMarkup(tree);
  check(!markup.includes('<!--'), 'static markup has the marks of React');
  check(visible(markup) === visible(html), 'the text of static markup');
};

/** Without a boundary the error of the component comes out, and the next render is not affected. */
export const errorsComeOut = (first: Shape, second: Shape) => {
  if (!isFirst()) return;
  const tree = page(element(first), element(second));
  const wanted =
    first === 'throws' || second === 'throws'
      ? 'threw broken'
      : first === 'waits' || second === 'waits'
      ? 'threw A component suspended'
      : undefined;
  const html = attempt(() => renderToString(tree));
  if (wanted !== undefined) check(html === wanted, 'the error');
  else check(visible(html) === text(first) + text(second), 'the text of the document');
  check(renderToString(h(Read)) === 'default', 'the context of the next render');
  check(attempt(() => renderToString(tree)) === html, 'a second render');
};

const Id = () => h('i', {id: useId()});

/** Texts next to each other stay apart for hydration, and the ids are those of a stream. */
export const separatesTexts = (count: 0 | 1 | 2 | 3, prefix: '' | 'a-') => {
  if (!isFirst()) return;
  const texts = Array.from({length: count}, (_, index) => `t${index}`);
  const html = renderToString(h('p', null, ...texts, h(Id)), {identifierPrefix: prefix});
  check(html.split('<!-- -->').length - 1 === Math.max(0, count - 1), 'the marks between texts');
  check(html.includes(`id="_${prefix}R_`), 'the prefix of an id');
};
