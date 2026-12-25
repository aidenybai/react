// What an app gives as code, styles, URLs of scripts and digests is in the document as it
// was, and doesn't end the element that it is in.
// @mutant react-dom-bindings/src/server/ReactFizzConfigDOM.js :: const styleRegex = /(<\/|<)(s)(tyle)/gi; => const styleRegex = /(<\/|<)(s)(tyle)/g;
// @mutant react-dom-bindings/src/server/ReactFizzConfigDOM.js :: const scriptRegex = /(<\/|<)(s)(cript)/gi; => const scriptRegex = /(<\/|<)(s)(cript)/g;
import {check} from '../../src/World.ts';
import {isFirst} from './Law.ts';
import {Browser, type BrowserNode} from './Browser.ts';
import {Await, Deferred, h, React, Render, Throw, world} from './Fizz.ts';

type Raw = '' | '<' | '/' | 's' | 'S' | 'cript' | 'CRIPT' | 'tyle' | '>' | '!--' | 'a';
type Piece = '' | '<' | '>' | '"' | "'" | '&' | 'amp;' | '\\' | '</script>' | '<!--' | '\n' | 'a';

/** The elements and the text of the scripts in a document. */
const parse = (html: string): {elements: Array<BrowserNode>; scripts: Array<string>} => {
  const scripts: Array<string> = [];
  const browser = new Browser(html, {onScript: code => scripts.push(code)});
  check(browser.problems.length === 0 && !browser.unclosed, 'the elements are not closed well');
  return {elements: browser.document.elements, scripts};
};

/** A browser reads `\u0073` in a script and `\73 ` in a style as an `s`. */
const readScript = (code: string): string => code.replace(/\\u0073/g, 's').replace(/\\u0053/g, 'S');
const readStyle = (css: string): string => css.replace(/\\73 /g, 's').replace(/\\53 /g, 'S');

const page = (options: any, ...children: Array<any>): Render => {
  const stream = Render.start(h('html', null, h('head'), h('body', null, ...children)), options);
  world.settle();
  stream.flow();
  return stream;
};

type Last = '' | 'cript>' | 'tyle>' | '<script>';

export const codeStaysInItsElement = (
  first: '' | '<' | '>' | 'a',
  second: Raw,
  third: '' | 's' | 'S',
  last: Last,
) => {
  if (!isFirst()) return;
  const text = first + second + third + last;
  const {output} = page(
    {bootstrap: text},
    h('style', {href: 'href', precedence: 'low'}, text),
    h('b', null, 'end'),
  );
  const {elements, scripts} = parse(output);
  const tags = elements.map(element => element.tagName).join();
  check(tags === 'HTML,HEAD,STYLE,BODY,B', 'the code makes elements');
  check(readStyle(elements[2].text) === text, 'the rules');
  // After these two, a browser takes the next `</script>` for a part of the code.
  check(!/<!--[^]*<script/i.test(scripts.join()), 'the code opens a comment with a script');
  check(text === '' || (scripts.length === 1 && readScript(scripts[0]) === text), 'the code');
};

export const attributesOfScripts = (first: Piece, second: Piece) => {
  if (!isFirst()) return;
  const text = first + second;
  const src = `/${text}`;
  const {output} = page(
    {bootstrapScripts: [src], bootstrapModules: [{src, integrity: text}], nonce: text},
    h('b', null, 'end'),
  );
  const preloads = parse(output).elements.filter(element => element.tagName === 'LINK');
  check(preloads.length === 2, 'the preloads');
  check(
    preloads.every(link => link.attributes.href === src),
    'the URL of a preload',
  );
  check(
    preloads.every(link => (link.attributes.nonce ?? '') === text),
    'the nonce of a preload',
  );
  const scripts = [...output.matchAll(/<script((?: [a-z]+="[^"]*")*)[^>]*>/gi)].map(
    match => parse(`<b${match[1]}></b>`).elements[0].attributes,
  );
  const external = scripts.filter(attributes => attributes.src !== undefined);
  check(external.length === 2 && external.every(each => each.src === src), 'the URL of a script');
  check(
    external.every(each => (each.nonce ?? '') === text),
    'the nonce of a script',
  );
  check((external[1].integrity ?? '') === text, 'the integrity of a script');
};

/** Digests are strings in the instructions, where `<` could end the script. */
export const stringsInInstructions = (first: Piece, second: Piece) => {
  if (!isFirst()) return;
  const text = first + second;
  const wait = new Deferred();
  const stream = page(
    {prefix: 'p-'},
    h(React.Suspense, {fallback: 'wait'}, h(Await, {on: wait}, h(Throw, {error: {message: text}}))),
    h('b', null, 'end'),
  );
  wait.resolve();
  world.settle();
  check(stream.ended === 'closed', 'the stream has not ended');
  const {elements, scripts} = parse(stream.output);
  const instruction = scripts[scripts.length - 1].match(/\$RX\((.*)\)$/s);
  check(instruction !== null, 'the instruction');
  const [id, digest] = JSON.parse(`[${instruction![1]}]`);
  check(digest === `digest of ${text}`, 'the digest');
  check(id === 'p-B:0', 'the id of the boundary');
  check(
    elements.some(element => element.attributes.id === id),
    'the element with this id',
  );
};
