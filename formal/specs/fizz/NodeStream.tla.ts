// renderToPipeableStream with a destination of Node that fills up, drains, closes or breaks.
// The shell is there at the start.
// @mutant react-dom/src/server/ReactDOMFizzServerNode.js :: function createDrainHandler(destination             , request         ) { => function createDrainHandler() { return () => {};
// @mutant react-dom/src/server/ReactDOMFizzServerNode.js :: abort(request, new Error(reason)); => abort(request, new Error('closed'));
import {world} from '../../src/World.ts';
import * as React from '../../.source/fizz/packages/react/index.js';
import {renderToPipeableStream} from '../../.source/fizz/packages/react-dom/src/server/ReactDOMFizzServerNode.js';
import {Browser} from './Browser.ts';
import {Deferred} from './createFizz.ts';

const {createElement: h, Suspense, use}: any = React;
type Name = 'large' | 'small';
const waits = {large: new Deferred(), small: new Deferred()};
const Wait = ({name}: {name: Name}) => use(waits[name]);

const calls: Array<string> = [];
const problems: Array<string> = [];
const listeners: Record<string, (error?: unknown) => void> = {};
let html = '';
let isFull = false;
let state: 'waits' | 'open' | 'ended' | 'closed' = 'waits';

/** Takes 700 characters at a time. */
const destination: any = {
  write(chunk: string | Uint8Array): boolean {
    if (state !== 'open') problems.push(`a write while the destination ${state}`);
    const text = typeof chunk === 'string' ? chunk : String.fromCharCode(...chunk);
    if (text === '') problems.push('an empty write');
    html += text;
    isFull = html.length % 700 < text.length;
    return !isFull;
  },
  end() {
    if (state !== 'open') problems.push(`an end while the destination ${state}`);
    state = 'ended';
  },
  destroy() {
    problems.push('the destination is destroyed');
  },
  on(name: string, listener: (error?: unknown) => void) {
    listeners[name] = listener;
  },
};

const stream = world.event(() =>
  renderToPipeableStream(
    h(
      'main',
      null,
      h(Suspense, {fallback: 'wait'}, h('p', null, h(Wait, {name: 'large'}))),
      h(Suspense, {fallback: 'wait'}, h('p', null, h(Wait, {name: 'small'}))),
    ),
    {
      progressiveChunkSize: 100,
      onShellReady: () => calls.push('shell'),
      onAllReady: () => calls.push('all'),
      onShellError: () => calls.push('shell error'),
      onError: (error: any) => void calls.push(error.message),
    } as any,
  ),
);

export const settle = (name: Name) => {
  if (!waits[name].isSettled) waits[name].resolve(name === 'large' ? 'large'.repeat(900) : name);
};

export const run = () => {
  world.runTask();
};

export const pipe = () => {
  if (state !== 'waits') return;
  state = 'open';
  world.event(() => stream.pipe(destination));
};

export const drain = () => {
  if (state !== 'open' || !isFull) return;
  isFull = false;
  world.event(() => listeners.drain());
};

/** The visitor leaves, or the socket breaks. */
export const leave = (how: 'close' | 'error') => {
  if (state !== 'open') return;
  state = 'closed';
  world.event(() => listeners[how](how === 'error' ? new Error('broken') : undefined));
};

export const writesWell = () => problems.length === 0;

/** "React currently only supports piping to one writable stream." */
export const takesOneDestination = () => {
  if (state === 'waits') return true;
  try {
    stream.pipe(destination);
    return false;
  } catch (error: any) {
    return error.message.includes('only supports piping to one');
  }
};

const count = (call: string): number => calls.filter(other => other === call).length;

/** `onAllReady` waits for all data or an abort, and `onError` gets the reason of the abort only. */
export const callsBackOnce = () => {
  const isReady = waits.large.isSettled && waits.small.isSettled;
  if (count('shell') !== 1 || count('all') > 1) return false;
  if (state === 'closed') return true;
  return count('all') === 1 ? isReady : !(isReady && world.idle);
};

export const reportsTheReason = () =>
  calls.every(
    call =>
      call === 'shell' ||
      call === 'all' ||
      (state === 'closed' && call === 'The destination stream closed early.') ||
      (state === 'closed' && call === 'The destination stream errored while writing data.'),
  ) && calls.length <= 4;

/** Nobody waits for a document that nobody reads. */
export const leavingEndsTheWork = () => state !== 'closed' || !world.idle || count('all') === 1;

export const documentIsWhole = () => {
  if (state !== 'ended') return true;
  const browser = new Browser(html);
  return (
    browser.problems.length === 0 &&
    !browser.unclosed &&
    browser.document.text === `${'large'.repeat(900)}small`
  );
};

/** With all data there, a stream that is idle and that isn't full has ended. */
export const nothingIsStuck = () =>
  state !== 'open' || isFull || !world.idle || !waits.large.isSettled || !waits.small.isSettled;
