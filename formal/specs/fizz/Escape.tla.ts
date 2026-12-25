// What an app renders as text comes back from a parser as it was, in each place that takes text.
// @mutant react-dom-bindings/src/server/escapeTextForBrowser.js :: escape = '&quot;'; => escape = '"';
// @mutant react-dom-bindings/src/server/escapeTextForBrowser.js :: escape = '&amp;'; => escape = '&';
import {check} from '../../src/World.ts';
import {isFirst} from './Law.ts';
import * as React from '../../.source/fizz-legacy/packages/react/index.js';
import {renderToStaticMarkup} from '../../.source/fizz-legacy/packages/react-dom/src/server/ReactDOMLegacyServerNode.js';
import {Browser, type BrowserNode} from './Browser.ts';

const h: any = (React as any).createElement;

type Piece = '' | '<' | '>' | '/' | '"' | "'" | '&' | 'amp;' | 'a' | '!--' | '-->' | ' ' | '=';

const parse = (element: unknown): Array<BrowserNode> => {
  const browser = new Browser(renderToStaticMarkup(element as any));
  check(browser.problems.length === 0 && !browser.unclosed, 'the elements are not closed well');
  return browser.document.childNodes;
};

/** Text and attributes of all kinds. */
export const markupHasTheText = (first: Piece, second: Piece, third: '' | 'amp;' | '>') => {
  if (!isFirst()) return;
  const text = first + second + third;
  const nodes = parse([
    h('p', {key: 1, title: text, 'data-x': text, className: text}, text),
    h('a', {key: 2, href: text}, text, 'b'),
    h('x-a', {key: 3, foo: text}),
    h('textarea', {key: 4, defaultValue: text}),
    h('input', {key: 5, defaultValue: text}),
    h('option', {key: 6, value: text}, text),
    h('p', {key: 7, style: {'--x': text}}),
  ]);
  check(nodes.length === 7, 'the text makes elements');
  const [p, a, custom, textarea, input, option, styled] = nodes;
  check(p.text === text && p.childNodes.length <= 1, 'the text of an element');
  check(p.attributes.title === text && p.attributes.class === text, 'an attribute');
  check(p.dataset.x === text, 'a data attribute');
  check(a.attributes.href === text && a.text === `${text}b`, 'a URL');
  check(custom.attributes.foo === text, 'an attribute of a custom element');
  check(textarea.text === text, 'a textarea');
  check(input.attributes.value === text, 'an input');
  check(option.attributes.value === text && option.text === text, 'an option');
  const style = styled.attributes.style;
  const isKept = style === undefined ? text.trim() === '' : style === `--x:${text.trim()}`;
  check(isKept, 'a custom property');
};
