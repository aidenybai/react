/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** A model that goes through the server and client entries of a platform, and what a reader has to get. */
import {world} from './World.ts';
import '../host/web.js';
import {webpack} from '../host/webpack.js';
import {Reader, isSame} from './flight-reader.ts';

export {webpack, world};

/** Of the bundler on the server, by the id of the module. */
export const manifest = {button: {id: 'client', chunks: ['7', 'seven.js'], name: '*'}};
/** Of the bundler of the server renderer, by the id on the client. */
export const consumer = {
  moduleMap: {client: {'*': {id: 'client', chunks: ['7', 'seven.js'], name: '*'}}},
  serverModuleMap: null,
  moduleLoading: {prefix: '/static/', crossOrigin: ''},
};
/** The module is in the chunk, so it isn't there before. */
const client = {Button: 'the button', give: () => replyArguments()};

/** Longer than the buffer of each platform, so that a write is split, with characters of one to four bytes. */
const long = 'é€𝄞 '.repeat(450);
const text = 'long enough for a row of text '.repeat(40);
/**
 * Two that fit in one buffer each, but not together, for the 2048 bytes of the
 * browser's buffer, and two for the 4096 bytes of the other ones.
 */
const bytes = [1500, 1501, 2100, 3000].map(length =>
  Uint8Array.from({length}, (_, index) => index * 7 + length),
);
const module = Promise.resolve('later');

/** `button` is a client reference that the entry of the platform made. */
export const createModel = (button: unknown) => ({
  text,
  long,
  bytes,
  later: module.then(value => ({value})),
  button,
  items: new ReadableStream({
    start(controller) {
      controller.enqueue({a: 1});
      controller.enqueue('b');
      controller.close();
    },
  }),
});
const expected = {
  text,
  long,
  bytes,
  later: {state: 'value', items: [], value: {value: 'later'}},
  button: 'the button',
  items: {state: 'value', items: [{a: 1}, 'b'], value: undefined},
};

const shared = {x: 1};
/** The arguments of a server function. */
export const replyArguments = () => [
  'first',
  new Map([['key', shared]]),
  shared,
  [new Uint8Array([1, 2]), 'é'],
  Promise.resolve({later: 1}),
];
const expectedArguments = [
  'first',
  new Map([['key', shared]]),
  shared,
  [new Uint8Array([1, 2]), 'é'],
  {state: 'value', items: [], value: {later: 1}},
];

/** The entries of a form, as a body gives them that is still being received. */
export const entriesOf = (body: any) => {
  const entries = [...body.entries()];
  return {
    [Symbol.asyncIterator]: () => ({
      next: () => Promise.resolve({done: entries.length === 0, value: entries.shift()}),
    }),
  };
};

/** Reads a response, and says whether it is there, and right. */
export const follow = (root: PromiseLike<unknown>, kind: 'model' | 'reply' = 'model') => {
  const reader = new Reader();
  const seen = reader.read(root);
  return {
    isSettled: (): boolean => reader.waiting === 0,
    isRight: (): boolean =>
      reader.waiting > 0 ||
      (seen.state === 'value' &&
        isSame(seen.value, kind === 'reply' ? expectedArguments : expected)),
    seen,
  };
};

/** Everything that the platform does on its own. */
export const run = (): void => {
  world.runMicrotasks();
  if (world.tasks.length > 0) world.runTask();
  else world.runTimer();
};
/** The network gives the next chunk of JavaScript. */
export const loadScript = (): void => {
  webpack.failing.shift();
  const load = webpack.loading.shift();
  if (load === undefined) return;
  webpack.modules.client = client;
  load();
};
/** The network fails to. */
export const failScript = (): void => {
  webpack.loading.shift();
  webpack.failing.shift()?.(new Error('offline'));
};

/** A stream that takes what `pipe` writes, and is read by the client at once. */
export class Pipe {
  private readonly listeners: Record<string, Array<(value?: unknown) => void>> = {};
  on(name: string, listener: (value?: unknown) => void): this {
    (this.listeners[name] ??= []).push(listener);
    return this;
  }
  emit(name: string, value?: unknown): void {
    (this.listeners[name] ?? []).forEach(listener => listener(value));
  }
  write(chunk: unknown): boolean {
    // The writer goes on with its buffer after the write.
    this.emit('data', chunk instanceof Uint8Array ? chunk.slice() : chunk);
    // It is full after each write, and has room in a later task.
    setImmediate(() => this.emit('drain'));
    return false;
  }
  end(): void {
    this.emit('end');
  }
  destroy(error: unknown): void {
    this.emit('error', error);
  }
}

export type Way = 'pipe' | 'stream' | 'prerender' | 'prerenderToNodeStream' | 'fetch';

/** The entries of a bundler, and what they get after the model or after the stream. */
export interface Entries {
  readonly Server: any;
  readonly Client: any;
  readonly server?: ReadonlyArray<unknown>;
  readonly nodeClient?: ReadonlyArray<unknown>;
  readonly webClient?: ReadonlyArray<unknown>;
  /** What `decodeReply` gets after the body. */
  readonly reply?: ReadonlyArray<unknown>;
}

/** Sends a model through the entries. Not every entry has each way. */
export const send = (
  way: Way,
  model: unknown,
  {Server, Client, server = [], nodeClient = [], webClient = []}: Entries,
): PromiseLike<unknown> => {
  if (way === 'pipe') {
    const pipe = new Pipe();
    const root = Client.createFromNodeStream(pipe, ...nodeClient);
    Server.renderToPipeableStream(model, ...server).pipe(pipe);
    return root;
  }
  if (way === 'stream')
    return Client.createFromReadableStream(
      Server.renderToReadableStream(model, ...server),
      ...webClient,
    );
  if (way === 'fetch')
    return Client.createFromFetch(
      Promise.resolve({body: Server.renderToReadableStream(model, ...server)}),
      ...webClient,
    );
  return way === 'prerender'
    ? Server.prerender(model, ...server).then(({prelude}: any) =>
        Client.createFromReadableStream(prelude, ...webClient),
      )
    : Server.prerenderToNodeStream(model, ...server).then(({prelude}: any) =>
        Client.createFromNodeStream(prelude, ...nodeClient),
      );
};

/** What a browser gets of a response that the server pipes. */
export const toWeb = (pipe: (destination: any) => void): ReadableStream =>
  new ReadableStream({
    start(controller) {
      const listeners: Record<string, () => void> = {};
      pipe({
        on: (name: string, listener: () => void) => void (listeners[name] = listener),
        write: (chunk: unknown) => {
          controller.enqueue(
            typeof chunk === 'string' ? new TextEncoder().encode(chunk) : (chunk as any).slice(),
          );
          return true;
        },
        end: () => controller.close(),
        destroy: (error: unknown) => controller.error(error),
      });
    },
  });
