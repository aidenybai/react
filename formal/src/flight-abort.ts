/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** A render with a promise that something can abort, through the entries of a bundler. */
import {Pipe, run as runWorld, world, type Entries} from './flight-platform.ts';
import {Reader, type Seen} from './flight-reader.ts';
import {CountingSignal} from './flight-signal.ts';

export type AbortWay =
  | 'stream'
  | 'cancel'
  | 'pipe'
  | 'prerender'
  | 'prerenderToNodeStream'
  | 'reply';
type Outcome = 'value' | 'error';

const reason = new Error('aborted');

export class AbortCheck {
  private readonly signal = new CountingSignal();
  private readonly errors: Array<unknown> = [];
  private readonly reader = new Reader();
  private readonly root: Seen;
  private readonly way: AbortWay;
  private readonly isEarly: boolean;
  private readonly settle: Partial<Record<Outcome, () => void>> = {};
  private stop: null | ((reason: unknown) => void) = null;
  private settled: 'no' | Outcome = 'no';
  /** What had come when it was aborted. */
  private settledAtAbort: null | 'no' | Outcome;
  private hasRun = false;
  /** The abort came before the model was rendered, so there is no root. */
  private isAbortedFirst: boolean;

  constructor(entries: Entries, way: AbortWay, isEarly: boolean) {
    this.way = way;
    this.isEarly = isEarly;
    this.isAbortedFirst = isEarly;
    this.settledAtAbort = isEarly ? 'no' : null;
    if (isEarly) this.signal.abort(reason);
    this.root = this.reader.read(Promise.resolve(this.start(entries)));
  }

  private start({
    Server,
    Client,
    server = [],
    nodeClient = [],
    webClient = [],
    reply = [],
  }: Entries): PromiseLike<unknown> {
    const {way, isEarly, signal, errors} = this;
    const later = new Promise((resolve, reject) => {
      this.settle.value = () => resolve('later');
      this.settle.error = () => reject('failed');
    });
    later.catch(() => {});
    const model = {now: Promise.resolve({a: 1}), later};
    const onError = (error: unknown): string => {
      errors.push(error);
      return 'digest';
    };
    const options = {signal, onError};
    if (way === 'reply')
      return Client.encodeReply(model, {signal}).then((body: unknown) =>
        Server.decodeReply(body, ...reply),
      );
    if (way === 'stream')
      return Client.createFromReadableStream(
        Server.renderToReadableStream(model, ...server, options),
        ...webClient,
      );
    if (way === 'cancel') {
      // Nobody but this reader has the stream, and it stops with the reason.
      const chunks = Server.renderToReadableStream(model, ...server, {onError}).getReader();
      this.stop = why => void chunks.cancel(why);
      if (isEarly) this.stop(reason);
      const readAll = (): Promise<void> =>
        chunks.read().then(({done}: {done: boolean}) => (done ? undefined : readAll()));
      return readAll();
    }
    if (way === 'prerender')
      return Server.prerender(model, ...server, options).then(({prelude}: any) =>
        Client.createFromReadableStream(prelude, ...webClient),
      );
    if (way === 'prerenderToNodeStream')
      return Server.prerenderToNodeStream(model, ...server, options).then(({prelude}: any) =>
        Client.createFromNodeStream(prelude, ...nodeClient),
      );
    const pipe = new Pipe();
    const root = Client.createFromNodeStream(pipe, ...nodeClient);
    const stream = Server.renderToPipeableStream(model, ...server, {onError});
    this.stop = stream.abort;
    if (isEarly) stream.abort(reason);
    stream.pipe(pipe);
    return root;
  }

  settles(outcome: Outcome): void {
    if (this.settled !== 'no') return;
    this.settled = outcome;
    this.settle[outcome]?.();
  }
  aborts(): void {
    if (this.settledAtAbort !== null) return;
    this.settledAtAbort = this.settled;
    this.isAbortedFirst = !this.hasRun;
    if (this.stop === null) this.signal.abort(reason);
    else this.stop(reason);
  }
  run(): void {
    this.hasRun = true;
    runWorld();
  }

  isDone(): boolean {
    return this.reader.waiting === 0 && world.idle;
  }
  canEnd(): boolean {
    return this.settled !== 'no' || this.settledAtAbort !== null;
  }
  /** A prerender only leaves out what is missing, and a reply has no error handler. */
  reportsTheReasonOnce(): boolean {
    const {errors, settled, way} = this;
    const isSilent = way === 'prerender' || way === 'prerenderToNodeStream' || way === 'reply';
    const aborted = errors.filter(error => error === reason).length;
    const others = errors.filter(error => error !== reason);
    return (
      (isSilent ? aborted === 0 : aborted <= 1) &&
      others.length <= 1 &&
      others.every(error => error === 'failed' && settled === 'error') &&
      (!this.isDone() || isSilent || this.settledAtAbort !== 'no' || aborted === 1)
    );
  }
  /** An abort in the same task as the promise can come before the promise is noticed. */
  givesWhatWasThere(): boolean {
    const {root, settled, way} = this;
    if (!this.isDone() || way === 'cancel') return true;
    // A rejected promise fails the whole reply.
    if (root.state !== 'value')
      return this.isAbortedFirst || (way === 'reply' && settled === 'error');
    const {now, later} = root.value as any;
    if (this.settledAtAbort === null && (now.value?.a !== 1 || later.state !== settled))
      return false;
    return later.state === 'error' || (settled === 'value' && later.value === 'later');
  }
  keepsNoListener(): boolean {
    return !this.isDone() || this.signal.count === 0;
  }
}
