// `onHeaders` of renderToReadableStream gets the preloads of a render as `Headers`, once: "We still
// call this with no headers because a user may be using it as a signal" (emitEarlyPreloads in
// ReactFizzConfigDOM.js). If the URL of one preload has a character above U+00FF, which is fine in
// `href`, then `onHeaders` is never called, the other preloads are lost too, and `onError` gets a
// TypeError from inside of React.
// `escapeHrefForLinkHeaderURLContext` keeps the character, and `new Headers` in the entries for web
// streams rejects it. On Node, `response.setHeader` rejects the same value. No issue reports it.
import {createElement as h} from 'react';
import {preload} from 'react-dom';
import {renderToReadableStream} from 'react-dom/server.edge';

const render = async (url: string): Promise<{links: Array<string>; errors: Array<string>}> => {
  const links: Array<string> = [];
  const errors: Array<string> = [];
  const App = () => {
    preload(url, {as: 'image', fetchPriority: 'high'});
    preload('/font.woff2', {as: 'font'});
    return h('p', null, 'text');
  };
  const stream = await renderToReadableStream(h(App), {
    onHeaders(headers: Headers) {
      links.push(headers.get('link') ?? 'no link');
    },
    onError(error: unknown) {
      errors.push(String(error));
    },
  } as any);
  await stream.cancel();
  return {links, errors};
};

console.log('/cat.png', await render('/cat.png'));
const result = await render('/猫.png');
console.log('/猫.png', result);
process.exit(result.links.length === 1 ? 0 : 1);
