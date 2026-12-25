// renderToReadableStream for edge runtimes: the promise, `allReady`, and a reader.
// The code is the one of `BrowserStream`, which has the failures and a reader that cancels.
// @mutant react-server/src/ReactFizzServer.js :: const onShellReady = request.onShellReady; => const onShellReady = request.onAllReady;
import {world} from '../../src/World.ts';
import {ByteStream} from './webStreams.ts';
import {Browser} from './Browser.ts';
import {Deferred} from './createFizz.ts';
import * as React from '../../.source/fizz-edge/packages/react/index.js';
import {renderToReadableStream} from '../../.source/fizz-edge/packages/react-dom/src/server/ReactDOMFizzServerEdge.js';

const {createElement: h, Suspense, use}: any = React;
type Part = 'shell' | 'content';
const waits = {shell: new Deferred(), content: new Deferred()};
const Wait = ({part}: {part: Part}) => use(waits[part]);
const outcomes: Array<string> = [];
const errors: Array<string> = [];
let stream: ByteStream | undefined;

world
  .event(() =>
    (renderToReadableStream as any)(
      h(
        'main',
        null,
        h(Wait, {part: 'shell'}),
        h(Suspense, {fallback: 'wait'}, h(Wait, {part: 'content'})),
      ),
      {onError: (error: any) => void errors.push(error.message)},
    ),
  )
  .then(
    (result: ByteStream) => {
      stream = result;
      outcomes.push('stream');
      result.allReady!.then(
        () => outcomes.push('all ready'),
        () => outcomes.push('all failed'),
      );
    },
    (error: any) => outcomes.push(`threw ${error.message}`),
  );

/** Fizz schedules its work with `setTimeout` here. */
const isIdle = (): boolean => world.idle && world.timers.length === 0;

export const settle = (part: Part) => {
  if (!waits[part].isSettled) waits[part].resolve(part);
};
export const run = () => {
  if (!world.runTask()) world.runTimer();
};
export const read = () => {
  stream?.read();
};

/** The promise gives the stream when the shell is there, or its error, and `allReady` comes later. */
export const settlesInOrder = () => {
  const [first, second] = outcomes;
  if (first === undefined) return true;
  return first === 'stream' && (second === undefined || second === 'all ready') && !outcomes[2];
};

export const streamIsWellFormed = () => {
  if (stream === undefined) return true;
  if (stream.problems.length > 0 || stream.state === 'failed') return false;
  if (stream.state !== 'closed') return true;
  const browser = new Browser(stream.text);
  return (
    browser.problems.length === 0 && !browser.unclosed && browser.document.text === 'shellcontent'
  );
};

export const reportsNoError = () => errors.length === 0;

/** A read that waits gets something once there is something. */
export const nothingIsStuck = () => {
  if (!isIdle() || !waits.shell.isSettled) return true;
  if (outcomes.length === 0) return false;
  return stream === undefined || !stream.isReading || !waits.content.isSettled;
};
