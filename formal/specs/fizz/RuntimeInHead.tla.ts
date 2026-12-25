// The external runtime of experimental builds, which loads before the document has a `<body>` and waits for
// it: with a boundary that needs a stylesheet, one that may fail, and a form that is sent early.
// @mutant react-dom-bindings/src/server/ReactDOMServerExternalRuntime.js :: domBodyObserver.observe(document.documentElement, {childList: true}); => void domBodyObserver;
import './runtimeInHead.ts';
import '../../.source/fizz-experimental/packages/react-dom-bindings/src/server/ReactDOMServerExternalRuntime.js';
import * as page from './runtimeDocument.ts';

let isLoaded = false;

export const settle = (part: 'styled' | 'plain' | 'plain fails') => {
  if (part === 'plain fails') page.settle('plain', 'failed');
  else page.settle(part, 'ready');
};
/** The parser goes on: to the start of the `<body>`, or with all that came. Then the observers run. */
export const receive = (end: 'body' | 'all') => {
  if (end === 'all') page.write();
  else page.write(page.bodyAt + '<body>'.length);
  page.observe();
};
export const load = () => {
  if (isLoaded || page.render.ended === 'open' || page.browser.unclosed) return;
  isLoaded = true;
  page.finish();
};
export const tick = () => {
  page.browser.runTimers();
};
export const settleSheet = (result: 'loaded' | 'failed') => {
  page.settleSheet(result);
};
export const submit = () => {
  // `RuntimeAtEnd` has a form that is sent later.
  if (!isLoaded) page.submit();
};

export const sendsNoScripts = () => page.sendsNoScripts();
export const keepsTheForm = () => page.keepsTheForm();
export const showsWhatIsReady = () => page.showsWhatIsReady();
export const endsRight = () => !isLoaded || page.endsRight();
