// "The component that renders `<link>` will suspend while the stylesheet is loading", if it has a
// `precedence` (https://react.dev/reference/react-dom/components/link).
// In a stream, a boundary is revealed with `$RR` and the stylesheets that it waits for. Here two
// boundaries need `shared.css`. The first one is still waiting for data, so only a preload of the
// stylesheet was written. Then the second one renders: it is revealed with a plain `$RC`, at once,
// and `shared.css` isn't in the document, not even as a link that loads. It is the same if the
// first one was sent already and `shared.css` still loads for it.
// `preloadLateStyles` clears `styleQueue.sheets` when it writes the preload. A component that
// renders the same stylesheet later finds it in `resumableState.styleResources`, but no longer in
// the queue, and so `pushLink` doesn't add it to the boundary. No issue reports it.
import {createElement as h, Suspense, use} from 'react';
import {renderToPipeableStream} from 'react-dom/server';
import {JSDOM, VirtualConsole} from 'jsdom';
import {PassThrough} from 'node:stream';

const deferred = () => {
  let resolve = (_: string) => {};
  const promise = new Promise<string>(done => {
    resolve = done;
  });
  return {promise, resolve};
};
const pause = (time: number = 20) => new Promise(resolve => setTimeout(resolve, time));

const first = deferred();
const slow = deferred();
const second = deferred();
const Wait = ({on}: {on: Promise<string>}) => use(on);
const Styles = () => h('link', {rel: 'stylesheet', href: 'shared.css', precedence: 'default'});
const Block = ({on}: {on: Promise<string>}) => {
  const text = use(on);
  return h('p', null, h(Styles), text);
};

// A browser that gets the document as it is written. jsdom loads no stylesheets here, so a
// boundary that waits for one stays on its fallback.
const {window} = new JSDOM('', {
  runScripts: 'dangerously',
  pretendToBeVisual: true,
  virtualConsole: new VirtualConsole(),
});
(window as any).matchMedia = () => ({matches: true});
const sink = new PassThrough();
let html = '';
sink.on('data', chunk => {
  html += chunk;
  window.document.write(String(chunk));
});

const {pipe} = renderToPipeableStream(
  h(
    'html',
    null,
    h(
      'body',
      null,
      h(
        Suspense,
        {fallback: 'wait for 1'},
        h(Block, {on: first.promise}),
        h(Wait, {on: slow.promise}),
      ),
      h(Suspense, {fallback: 'wait for 2'}, h(Block, {on: second.promise})),
    ),
  ),
  {
    onShellReady() {
      pipe(sink);
    },
  },
);
await pause();
first.resolve('first');
await pause();
second.resolve('second');
await pause(600);

const {document} = window;
const isShown = [...document.querySelectorAll('p')].some(
  p => p.textContent === 'second' && p.closest('[hidden]') === null,
);
const links = [...document.querySelectorAll('link')].map(
  link => `${link.rel} ${link.getAttribute('href')}`,
);
console.log({isShown, links});
process.exit(isShown && !links.includes('stylesheet shared.css') ? 1 : 0);
