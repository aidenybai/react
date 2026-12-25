// `browser()`, with which a component asks for the client: it is read with `use` in the shell or in a
// boundary, before or after other data, or an abort has it as its reason. A boundary goes to the client
// with an empty digest and `onBrowserBailout` hears of it, but not `onError`. A shell can't do that.
// @mutant react-server/src/ReactFizzServer.js :: return REACT_RECOVERABLE_DIGEST; => return undefined;
// @mutant react-server/src/ReactFizzServer.js :: const isRecoverableReason = isRecoverableError(error); => const isRecoverableReason = false;
import {browser} from '../../.source/fizz-text/packages/react-dom/src/shared/ReactDOMBrowser.js';
import {Await, Deferred, h, React, Render, world} from './Fizz.ts';
import {Browser, type BrowserNode} from './Browser.ts';
import {removeStacks} from './emptyError.ts';

removeStacks();

type Place = 'shell' | 'first' | 'nowhere';
type Name = 'first' | 'second';
const names: ReadonlyArray<Name> = ['first', 'second'];
const waits = {shell: new Deferred(), first: new Deferred(), second: new Deferred()};

let place: Place = 'nowhere';
let isPrerender = false;
let render: Render | undefined;
/** How often the reason was asked for. It is only made for a server that needs it. */
let reasons = 0;
let abortedWith: 'none' | 'browser' | 'error' = 'none';
let wasShellReady = false;
/** Whether the prerender left something for a request. */
let leftSomething = false;

const token = browser(() => {
  reasons++;
  return 'reason';
});
const BrowserOnly = (): any => {
  React.use(token as any);
  return 'never';
};

export const start = (where: Place, kind: 'render' | 'prerender') => {
  if (render !== undefined) return;
  place = where;
  isPrerender = kind === 'prerender';
  const boundary = (name: Name) =>
    h(
      React.Suspense,
      {fallback: h('i', {title: name})},
      h(Await, {on: waits[name]}, h('p', {title: name}), place === name && h(BrowserOnly)),
    );
  const element = h(
    'main',
    null,
    h(Await, {on: waits.shell}, place === 'shell' && h(BrowserOnly)),
    boundary('first'),
    boundary('second'),
  );
  render = isPrerender ? Render.prerender(element) : Render.start(element);
};
export const settle = (name: 'shell' | Name) => {
  // Data that comes after an abort is for `StreamAbort`.
  if (render === undefined || abortedWith !== 'none' || waits[name].isSettled) return;
  waits[name].resolve();
};
export const run = () => {
  world.settle();
};
export const pull = () => {
  if (render === undefined || render.isFlowing || render.ended !== 'open') return;
  if (render.count(isPrerender ? 'onAllReady' : 'onShellReady') === 0) return;
  leftSomething = isPrerender && render.postponed !== null;
  render.flow();
};
export const abort = (reason: 'browser' | 'error') => {
  if (render === undefined || abortedWith !== 'none' || render.count('onAllReady') > 0) return;
  abortedWith = reason;
  wasShellReady = render.count('onShellReady') > 0;
  render.abort(reason === 'browser' ? token : new Error('stop'));
};

const count = (name: string): number => render?.count(name) ?? 0;
/** A component or an abort asks for the client in the shell, where nothing shows without it. */
const isBroken = (): boolean => count('onShellError') > 0;
const markers = (): Array<BrowserNode> => {
  const browserOf = new Browser(render!.output);
  const [main] = browserOf.document.childNodes;
  return main.childNodes.filter(node => node.nodeType === 8 && node.data.startsWith('$'));
};

/** `onError` hears of `browser()` only if the shell breaks, and then of nothing that names the token. */
export const onErrorIsForErrors = () =>
  isBroken() ||
  (count('onError') === count('onError stop') &&
    (abortedWith === 'error' || count('onError') === 0));

/** The boundary with the component calls `onBrowserBailout` once, and so does each that is aborted. */
export const bailsOutOnce = () => {
  const own = place === 'nowhere' ? 0 : 1;
  const most = own + (abortedWith === 'browser' ? 3 : 0);
  return count('onBrowserBailout') <= most && reasons <= own + (abortedWith === 'browser' ? 1 : 0);
};

/** The shell breaks if it needs a browser, or if it isn't there when an abort asks for one. */
export const breaksForAReason = () =>
  !isBroken() ||
  (place === 'shell' && waits.shell.isSettled) ||
  (abortedWith !== 'none' && !wasShellReady && !(isPrerender && abortedWith === 'error'));

/** What needs a browser is never postponed: a server that goes on couldn't write it either. */
export const postponesOnlyTheRest = () => !leftSomething || abortedWith === 'error';

/** In the document a boundary has its content, or is for the client. The digest says why. */
export const documentSaysWhy = () => {
  if (render === undefined || render.ended !== 'closed') return true;
  const isPostponed = isPrerender && abortedWith === 'error';
  if (render.output === '') return isPostponed && !wasShellReady;
  return markers().every((marker, index) => {
    const name = names[index];
    const next = marker.nextSibling!;
    if (marker.data === '$') return next.attributes.title === name && place !== name;
    if (marker.data === '$?') return isPostponed;
    if (marker.data !== '$!' || next.tagName !== 'TEMPLATE') return false;
    // An empty digest is the sign for a browser, and an error never has it.
    const {dgst} = next.dataset;
    if (dgst === '') return place === name || abortedWith === 'browser';
    return dgst === 'digest of stop' && abortedWith === 'error' && !isPrerender;
  });
};

/** With all data there, or after an abort, the render is done. */
export const nothingIsStuck = () =>
  render === undefined ||
  !world.idle ||
  isBroken() ||
  count('onAllReady') === 1 ||
  (abortedWith === 'none' && names.concat('shell' as any).some(name => !waits[name].isSettled));
