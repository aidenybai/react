// prerender for browsers: the shell and the content come or fail, or a signal stops them. `StaticStream`
// checks the same code of the entry for edge runtimes, and what goes on from `postponed`.
// @mutant react-dom/src/server/ReactDOMFizzStaticBrowser.js :: let onHeadersImpl; => let onHeadersImpl; children = 'shell';
import {world} from '../../src/World.ts';
import {ByteStream} from './webStreams.ts';
import {Browser} from './Browser.ts';
import {Deferred} from './createFizz.ts';
import {Signal} from './markup.ts';
import * as React from '../../.source/fizz-edge/packages/react/index.js';
import {prerender} from '../../.source/fizz-edge/packages/react-dom/src/server/ReactDOMFizzStaticBrowser.js';

const {createElement: h, Suspense, use}: any = React;
type Part = 'shell' | 'content';
const parts: ReadonlyArray<Part> = ['shell', 'content'];
const waits = {shell: new Deferred(), content: new Deferred()};
const results: Partial<Record<Part, 'ready' | 'failed'>> = {};
const Wait = ({part}: {part: Part}) => use(waits[part]);
const signal = new Signal();
/** What the promise gave, and then what came after it. */
const outcomes: Array<string> = [];
let prelude: ByteStream | undefined;
let postponed: any;

const element = h(
  'main',
  null,
  h(Wait, {part: 'shell'}),
  h(Suspense, {fallback: 'wait'}, h(Wait, {part: 'content'})),
);
world
  .event(() => (prerender as any)(element, {signal, onError() {}}))
  .then(
    (result: any) => {
      outcomes.push('prelude');
      ({prelude, postponed} = result);
    },
    (error: any) => outcomes.push(`threw ${error.message}`),
  );

export const settle = (part: Part, result: 'ready' | 'failed') => {
  if (waits[part].isSettled || outcomes.length > 0) return;
  results[part] = result;
  if (result === 'ready') waits[part].resolve(part);
  else waits[part].reject(new Error(part));
};
export const run = () => {
  if (!world.runTask()) world.runTimer();
};
export const abort = () => {
  if (!signal.aborted) world.event(() => signal.abort(new Error('stop')));
};
export const read = () => {
  prelude?.read();
};

/** An error in the shell rejects the promise. An abort doesn't: it postpones what is left. */
export const settlesOnce = () =>
  outcomes.length === 0 ||
  (outcomes.length === 1 && (outcomes[0] === 'prelude' || results.shell === 'failed'));

export const settlesInTheEnd = () => {
  if (!world.idle || world.timers.length > 0 || outcomes.length > 0) return true;
  return !signal.aborted && parts.some(part => results[part] === undefined);
};

/** The prelude is whole at the first read, and shows what was there in time. */
export const preludeIsRight = () => {
  if (prelude === undefined || prelude.state === 'open') return prelude?.isReading !== true;
  if (prelude.state !== 'closed' || prelude.problems.length > 0) return false;
  if (prelude.text === '') return signal.aborted && postponed !== null;
  const browser = new Browser(prelude.text);
  const isWhole = browser.document.text === 'shellcontent';
  return (
    browser.problems.length === 0 &&
    !browser.unclosed &&
    (isWhole || browser.document.text === 'shellwait') &&
    (results.content !== 'failed' || !isWhole) &&
    (results.content === undefined ? postponed !== null : true)
  );
};
