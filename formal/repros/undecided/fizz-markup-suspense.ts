// `renderToHTML` of react-markup is for e-mails and feeds: "this does not support streaming or
// Suspense boundaries [...] since there's no feasible way to "client render" or patch up the document"
// (https://github.com/react/react/pull/30105), and "it's always set to `Infinity`" is there so "there's
// never any scripts" (https://github.com/react/react/pull/33027). A <Suspense> whose content suspends
// gives a document with the fallback, the content in a hidden element, and a script that swaps them.
// It doesn't wait for the content before it writes, and it throws no error either.
// Undecided: boundaries aren't supported, so the right result (an error, or the content) is unclear.
// react-markup is only in the experimental channel, so this runs the source that the specs load. The
// published 0.0.0-experimental-0572957b-20261221 gives the same.
import {createElement as h, Suspense} from '../../.source/markup-client/packages/react/index.js';
import {experimental_renderToHTML as renderToHTML} from '../../.source/markup-client/packages/react-markup/src/ReactMarkupClient.js';

const Slow = async () => {
  await new Promise(resolve => setTimeout(resolve, 20));
  return h('p', null, 'the content');
};
const html = await renderToHTML(h('main', null, h(Suspense, {fallback: 'wait'}, h(Slow as any))));
console.log(html);
process.exit(html.includes('<script>') ? 1 : 0);
