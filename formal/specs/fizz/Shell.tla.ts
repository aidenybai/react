// A shell that waits, fails or is aborted before it is there, and a boundary whose fallback waits.
// At most one component of the shell fails. The content is small, since a large one has the bugs
// repros/bugs/fizz-abort-suspended-fallback.ts and fizz-complete-segment.ts.
// @mutant react-server/src/ReactFizzServer.js :: const onShellError = request.onShellError; => const onShellError = () => {};
import {Await, Deferred, h, React, Render, world} from './Fizz.ts';
import {Browser, show} from './Browser.ts';

type Name = 'shell' | 'fallback' | 'content';
const waits = {shell: new Deferred(), fallback: new Deferred(), content: new Deferred()};
const failed: Array<Name> = [];
let isAborted = false;
let isShellThereAtAbort = false;

const render = Render.start(
  h(
    'main',
    null,
    h(
      React.Suspense,
      {fallback: h('i', null, h(Await, {on: waits.fallback}, 'wait'))},
      h('p', null, h(Await, {on: waits.content}, 'content')),
    ),
    h(Await, {on: waits.shell}, 'shell'),
  ),
);

export const settle = (name: Name, result: 'ready' | 'failed') => {
  if (waits[name].isSettled || render.ended !== 'open') return;
  // Data that comes after an abort is the same for each part.
  if (isAborted && name !== 'shell') return;
  // The fallback is part of the shell while the content isn't there.
  const isShell = (other: Name) => other !== 'content';
  if (result === 'failed' && isShell(name) && failed.some(isShell)) return;
  if (result === 'ready') waits[name].resolve();
  else {
    failed.push(name);
    waits[name].reject(new Error(name));
  }
};
export const run = () => {
  world.runTask();
};
export const pull = () => {
  if (!render.isFlowing && render.ended === 'open') render.flow();
};
export const abort = () => {
  if (isAborted || render.ended !== 'open') return;
  // The bug of repros/bugs/fizz-abort-suspended-fallback.ts.
  if (failed.includes('content') && render.request.allPendingTasks > 0) return;
  isAborted = true;
  isShellThereAtAbort = render.count('onShellReady') > 0;
  render.abort(new Error('stop'));
};

const isBroken = (): boolean => render.count('onShellError') > 0;

/** `onShellReady` or `onShellError`, once, and `onAllReady` only after `onShellReady`. */
export const callsBackOnce = () => {
  const {calls} = render;
  const ready = render.count('onShellReady');
  const all = render.count('onAllReady');
  if (ready + render.count('onShellError') > 1 || all > 1) return false;
  // The order is for shells that don't break.
  if (isBroken()) return true;
  return all === 0 || (ready === 1 && calls.indexOf('onShellReady') < calls.indexOf('onAllReady'));
};

/** A shell that breaks has its reason, `onError` gets it first, and nothing is written. */
export const brokenShellsHaveAReason = () => {
  if (!isBroken()) return true;
  const {calls} = render;
  const at = calls.findIndex(call => call.startsWith('onShellError'));
  const reason = calls[at].slice('onShellError '.length);
  return (
    render.output === '' &&
    render.ended !== 'closed' &&
    calls.slice(0, at).includes(`onError ${reason}`) &&
    (reason === 'stop' ? isAborted && !isShellThereAtAbort : failed.includes(reason as Name))
  );
};

/** What fails after the shell is there doesn't break it. */
export const shellStays = () =>
  render.count('onShellReady') === 0 || (!isBroken() && render.ended !== 'failed');

export const documentIsRight = () => {
  if (render.ended !== 'closed') return true;
  const html = render.output;
  const browser = new Browser(html);
  if (browser.problems.length > 0 || browser.unclosed) return false;
  // Without what is left hidden after the end of the page, such as a part of content that failed.
  const [page] = show(browser.document).split('</main>');
  const text = `${page.replace(/<template[^>]*><\/template>/, '')}</main>`;
  if (text === '<main><p>content</p>shell</main>') return waits.content.isSettled;
  return (
    ['<main><i>wait</i>shell</main>', '<main><i></i>shell</main>'].includes(text) &&
    (failed.includes('content') || isAborted)
  );
};

export const nothingIsStuck = () =>
  !world.idle ||
  !render.isFlowing ||
  render.ended !== 'open' ||
  !(isAborted || (waits.shell.isSettled && waits.fallback.isSettled && waits.content.isSettled));
