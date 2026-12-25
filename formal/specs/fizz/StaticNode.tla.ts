// prerenderToNodeStream: a signal stops it at any point, a reader takes the prelude, and
// `resumeAndPrerenderToNodeStream` or `resumeToPipeableStream` goes on with what it postponed.
// @mutant react-dom/src/server/ReactDOMFizzStaticNode.js :: write(chunk) { => write(chunk) { return true;
import {world} from '../../src/World.ts';
import {Browser} from './Browser.ts';
import {Deferred} from './createFizz.ts';
import {Signal} from './markup.ts';
import * as React from '../../.source/fizz/packages/react/index.js';
import {resumeToPipeableStream} from '../../.source/fizz/packages/react-dom/src/server/ReactDOMFizzServerNode.js';
import {
  prerenderToNodeStream,
  resumeAndPrerenderToNodeStream,
} from '../../.source/fizz/packages/react-dom/src/server/ReactDOMFizzStaticNode.js';

const {createElement: h, Suspense, use}: any = React;
type Part = 'shell' | 'content';
const waits = {shell: new Deferred(), content: new Deferred()};
const Wait = ({part}: {part: Part}) => use(waits[part]);
const element = h(
  'main',
  null,
  h(Wait, {part: 'shell'}),
  h(Suspense, {fallback: 'wait'}, h(Wait, {part: 'content'})),
);
const signal = new Signal();
const problems: Array<string> = [];
let html = '';
let phase: 'prerender' | 'prelude' | 'done' | 'resume' = 'prerender';
let prelude: any;
let postponed: any;
let hasGoneOn = false;
let isEnded = false;

const take = (result: any) => {
  ({prelude} = result);
  // The state goes through a store until the request comes.
  postponed = JSON.parse(JSON.stringify(result.postponed));
  phase = 'prelude';
};
const fail = (error: any) => problems.push(`threw ${error.message}`);
const append = (chunk: string | Uint8Array) => {
  html += typeof chunk === 'string' ? chunk : String.fromCharCode(...chunk);
};
world.event(() => (prerenderToNodeStream as any)(element, {signal, onError() {}})).then(take, fail);

export const settle = (part: Part) => {
  if (!waits[part].isSettled) waits[part].resolve(part);
};
export const run = () => {
  world.runTask();
};
export const abort = () => {
  if (!signal.aborted) world.event(() => signal.abort(new Error('stop')));
};
/** The reader takes one piece of the prelude. */
export const read = () => {
  if (phase !== 'prelude') return;
  world.event(() => prelude.take()).forEach(append);
  if (!prelude.readableEnded) return;
  problems.push(...prelude.problems);
  phase = 'done';
  isEnded = postponed === null;
};
export const goOn = (how: 'resume' | 'prerender again') => {
  if (phase !== 'done' || postponed === null || hasGoneOn) return;
  hasGoneOn = true;
  if (how === 'prerender again') {
    phase = 'prerender';
    world.event(() => (resumeAndPrerenderToNodeStream as any)(element, postponed)).then(take, fail);
    return;
  }
  phase = 'resume';
  const destination = {
    write(chunk: string | Uint8Array): boolean {
      append(chunk);
      return true;
    },
    end() {
      isEnded = true;
    },
    destroy: fail,
    on() {},
  };
  world.event(() => {
    const stream = (resumeToPipeableStream as any)(element, postponed, {
      onShellReady: () => void stream.pipe(destination),
    });
  });
};

export const nothingGoesWrong = () => problems.length === 0;

export const documentIsWhole = () => {
  if (!isEnded) return true;
  const browser = new Browser(html);
  return (
    browser.problems.length === 0 && !browser.unclosed && browser.document.text === 'shellcontent'
  );
};

/** Something is left to do exactly if some data wasn't there. */
export const postponesWhatIsLeft = () =>
  phase !== 'done' || postponed !== null || (waits.shell.isSettled && waits.content.isSettled);

export const nothingIsStuck = () => {
  if (!world.idle || phase === 'prelude' || phase === 'done') return true;
  if (phase === 'prerender' && signal.aborted && !hasGoneOn) return false;
  return !waits.shell.isSettled || !waits.content.isSettled || isEnded;
};
