// The `Link` header that `onHeaders` gets: it fits the limit, a parser reads the URLs back, and each
// resource is in the header or in the document.
// URLs have no characters above U+00FF: repros/bugs/fizz-headers-non-latin.ts.
// @mutant react-dom-bindings/src/server/ReactFizzConfigDOM.js :: return '%3E'; => return '>';
// @mutant react-dom-bindings/src/server/ReactFizzConfigDOM.js :: return '%22'; => return '"';
import {check} from '../../src/World.ts';
import {isFirst} from './Law.ts';
import * as Float from '../../.source/fizz-text/packages/react-dom/src/shared/ReactDOMFloat.js';
import {decode} from './Browser.ts';
import {h, Render, world} from './Fizz.ts';

type Piece = '' | '<' | '>' | ';' | ',' | '"' | "'" | '\n' | '\r' | ' ' | 'a' | '=' | '&';

const float = Float as any;

/** The links of a header: the URL and the parameters of each. */
const parseLink = (header: string): Array<{url: string; parameters: Record<string, string>}> => {
  check(!/[\r\n]/.test(header), 'the header has a line end');
  const links: Array<{url: string; parameters: Record<string, string>}> = [];
  let rest = header;
  while (rest !== '') {
    const match = rest.match(/^<([^>]*)>((?:; [a-z]+=(?:"[^"]*"|[a-z-]+))*)(?:, |$)/);
    check(match !== null, `not a list of links: ${rest}`);
    const parameters = Object.fromEntries(
      [...match![2].matchAll(/; ([a-z]+)=(?:"([^"]*)"|([a-z-]+))/g)].map(
        ([, name, quoted, token]) => [name, quoted ?? token],
      ),
    );
    links.push({url: match![1], parameters});
    rest = rest.slice(match![0].length);
  }
  return links;
};
const decodeUrl = (url: string): string =>
  url.replace(/%(3C|3E|0A|0D|22|27|3B|2C)/g, (_, code: string) =>
    String.fromCharCode(parseInt(code, 16)),
  );

const run = (Component: () => any, limit?: number): {link: string; html: string} => {
  const headers: Array<string> = [];
  const render = Render.start(h(Component), {
    onHeaders: ({Link}: {Link?: string}) => headers.push(Link ?? ''),
    maxHeadersLength: limit,
  });
  world.settle();
  render.flow();
  check(render.ended === 'closed', 'the stream has not ended');
  check(headers.length === 1, '`onHeaders` runs once');
  return {link: headers[0], html: render.output};
};

export const parsersReadTheUrl = (first: Piece, second: Piece) => {
  if (!isFirst()) return;
  const text = `${first}${second}a`;
  const {link, html} = run(() => {
    float.preload(`/${text}`, {as: 'image', fetchPriority: 'high', type: text});
    float.preload('/font', {as: 'font'});
    float.preconnect(`https://a.b/${text}`);
    return null;
  });
  const links = parseLink(link);
  check(links.length === 3, 'the links');
  const image = links.find(({parameters}) => parameters.as === 'image')!;
  check(decodeUrl(image.url) === `/${text}`, 'the URL');
  check(decodeUrl(image.parameters.type ?? '') === text, 'a parameter');
  const connect = links.find(({parameters}) => parameters.rel === 'preconnect')!;
  check(decodeUrl(connect.url) === `https://a.b/${text}`, 'the URL of a connection');
  check(!html.includes('<link'), 'the document repeats a link');
};

export const keepsTheLimit = (
  fonts: 0 | 1 | 2 | 3,
  images: 0 | 1 | 2 | 3,
  limit: 0 | 1 | 60 | 61 | 62 | 100 | 200 | 1000,
) => {
  if (!isFirst()) return;
  const urls = [
    ...Array.from({length: fonts}, (_, index) => `/font${index}`),
    ...Array.from({length: images}, (_, index) => `/image${index}`),
  ];
  const {link, html} = run(() => {
    for (const url of urls) {
      if (url.startsWith('/font')) float.preload(url, {as: 'font'});
      else float.preload(url, {as: 'image', fetchPriority: 'high'});
    }
    return null;
  }, limit);
  check(link.length <= limit, 'the header is too long');
  const inHeader = parseLink(link).map(({url}) => url);
  const inDocument = [...html.matchAll(/<link [^>]*href="([^"]*)"/g)].map(match =>
    decode(match[1]),
  );
  check(
    [...inHeader, ...inDocument].sort().join() === urls.sort().join(),
    'each URL is there once',
  );
};
