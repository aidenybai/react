// prerender for edge runtimes: a signal stops it at any point, and `resume` or `resumeAndPrerender`
// goes on with what it postponed.
// @mutant react-server/src/ReactFizzServer.js :: boundary.status = POSTPONED; => boundary.status = COMPLETED;
import {world} from '../../src/World.ts';
import {ByteStream} from './webStreams.ts';
import {Browser} from './Browser.ts';
import {Deferred} from './createFizz.ts';
import {Signal} from './markup.ts';
import * as React from '../../.source/fizz-edge/packages/react/index.js';
import {resume} from '../../.source/fizz-edge/packages/react-dom/src/server/ReactDOMFizzServerEdge.js';
import {
  prerender,
  resumeAndPrerender,
} from '../../.source/fizz-edge/packages/react-dom/src/server/ReactDOMFizzStaticEdge.js';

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
let phase: 'prerender' | 'done' | 'resume' | 'prerender again' = 'prerender';
let postponed: any = undefined;
let stream: ByteStream | undefined;
let isEnded = false;

/** Reads a stream that has all that it will have. */
const readAll = (prelude: ByteStream): string => {
  prelude.read();
  if (prelude.state !== 'closed') problems.push(`a prelude is ${prelude.state} after a read`);
  problems.push(...prelude.problems);
  return prelude.text;
};
const take = (result: any) => {
  html += readAll(result.prelude);
  // The state goes through a store until the request comes.
  postponed = JSON.parse(JSON.stringify(result.postponed));
  phase = 'done';
  isEnded = postponed === null;
};
const onError = () => {};
const fail = (error: any) => problems.push(`threw ${error.message}`);

world.event(() => (prerender as any)(element, {signal, onError})).then(take, fail);

/** Fizz schedules its work with `setTimeout` here. */
const isIdle = (): boolean => world.idle && world.timers.length === 0;

export const settle = (part: Part) => {
  if (!waits[part].isSettled) waits[part].resolve(part);
};
export const run = () => {
  if (!world.runTask()) world.runTimer();
};
export const abort = () => {
  if (!signal.aborted) world.event(() => signal.abort(new Error('stop')));
};
export const goOn = (how: 'resume' | 'prerender again') => {
  if (phase !== 'done' || postponed === null) return;
  phase = how;
  if (how === 'resume') {
    world
      .event(() => (resume as any)(element, postponed))
      .then((result: ByteStream) => {
        stream = result;
      }, fail);
  } else world.event(() => (resumeAndPrerender as any)(element, postponed)).then(take, fail);
};
export const read = () => {
  stream?.read();
  if (stream !== undefined && stream.state === 'closed' && !isEnded) {
    html += stream.text;
    problems.push(...stream.problems);
    isEnded = true;
  }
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
  if (!isIdle() || (phase === 'prerender' && !signal.aborted)) return true;
  if (!waits.shell.isSettled || !waits.content.isSettled) return phase !== 'prerender';
  return phase === 'done' || (phase === 'resume' && stream !== undefined);
};
