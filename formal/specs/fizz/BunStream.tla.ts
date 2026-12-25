// renderToReadableStream for Bun, whose direct stream hands the reader's controller to React at the first
// read and takes text.
// @mutant react-dom/src/server/ReactDOMFizzServerBun.js :: abort(request, reason); => abort(request, new Error('closed'));
import {world} from '../../src/World.ts';
import {Browser} from './Browser.ts';
import {Deferred} from './createFizz.ts';
import * as React from '../../.source/fizz-bun/packages/react/index.js';
import {renderToReadableStream} from '../../.source/fizz-bun/packages/react-dom/src/server/ReactDOMFizzServerBun.js';

const {createElement: h, Suspense, use}: any = React;
type Part = 'shell' | 'content';
const waits = {shell: new Deferred(), content: new Deferred()};
const Wait = ({part}: {part: Part}) => use(waits[part]);
const failed: Array<Part> = [];
const errors: Array<string> = [];
const outcomes: Array<string> = [];
let stream: DirectStream | undefined;

const problems: Array<string> = [];
/** The direct stream of Bun, as its docs describe it: `pull` runs once, and `end` closes it. */
class DirectStream {
  text = '';
  state: 'unread' | 'open' | 'closed' | 'failed' | 'cancelled' = 'unread';
  allReady: Promise<void> | undefined;
  private readonly source: any;
  constructor(source: any) {
    this.source = source;
    if (source.type !== 'direct') problems.push(`a stream of type ${source.type}`);
  }
  read(): void {
    if (this.state !== 'unread') return;
    this.state = 'open';
    const end = (state: 'closed' | 'failed') => () => {
      if (this.state !== 'open') problems.push(`${state} after it ${this.state}`);
      this.state = state;
    };
    const write = (chunk: unknown): number => {
      if (this.state !== 'open') problems.push(`a write after it ${this.state}`);
      if (typeof chunk !== 'string' || chunk === '') problems.push('a chunk without text');
      this.text += chunk;
      return String(chunk).length;
    };
    const controller = {write, end: end('closed'), error: end('failed'), flush: () => 0};
    world.event(() => this.source.pull(controller));
  }
  cancel(): void {
    if (this.state !== 'open') return;
    this.state = 'cancelled';
    world.event(() => this.source.cancel(new Error('cancelled')));
  }
}
(globalThis as any).ReadableStream = DirectStream;
// `Buffer.byteLength` is all that the text of a page needs.
(globalThis as any).Buffer ??= {byteLength: (text: string) => text.length};

const element = h(
  'main',
  null,
  h(Wait, {part: 'shell'}),
  h(Suspense, {fallback: 'wait'}, h(Wait, {part: 'content'})),
);
const onError = (error: any) => void errors.push(error.message);
world
  .event(() => (renderToReadableStream as any)(element, {onError}))
  .then(
    (result: DirectStream) => {
      stream = result;
      outcomes.push('stream');
      result.allReady!.then(
        () => outcomes.push('all ready'),
        () => outcomes.push('all failed'),
      );
    },
    (error: any) => outcomes.push(`threw ${error.message}`),
  );

export const settle = (part: Part, result: 'ready' | 'failed') => {
  if (waits[part].isSettled) return;
  if (result === 'ready') waits[part].resolve(part);
  else {
    failed.push(part);
    waits[part].reject(new Error(part));
  }
};
export const run = () => {
  if (!world.runTask()) world.runTimer();
};
export const read = () => {
  stream?.read();
};
export const cancel = () => {
  stream?.cancel();
};

export const writesWell = () => problems.length === 0 && stream?.state !== 'failed';

export const settlesInOrder = () => {
  const [first, second] = outcomes;
  if (first === undefined) return true;
  if (first === 'threw shell') return failed.includes('shell') && second === undefined;
  if (first !== 'stream' || failed.includes('shell')) return false;
  return second === undefined || (second === 'all ready' && outcomes.length === 2);
};

export const documentIsWhole = () => {
  if (stream?.state !== 'closed') return true;
  const browser = new Browser(stream.text);
  const text = failed.includes('content') ? 'shellwait' : 'shellcontent';
  return browser.problems.length === 0 && !browser.unclosed && browser.document.text === text;
};

/** The reason of the reader reaches `onError`, and each error comes once. */
export const reportsEachErrorOnce = () =>
  errors.every(
    (error, index) =>
      (failed.includes(error as Part) ||
        (error === 'cancelled' && stream?.state === 'cancelled')) &&
      errors.indexOf(error) === index,
  );

export const nothingIsStuck = () => {
  const isIdle = world.idle && world.timers.length === 0;
  if (!isIdle || !waits.shell.isSettled) return true;
  if (outcomes.length === 0) return false;
  return stream?.state !== 'open' || !waits.content.isSettled;
};
