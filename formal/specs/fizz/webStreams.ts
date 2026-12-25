/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The web streams under the entries for edge runtimes and browsers, whose reader the model drives. */
import {world} from '../../src/World.ts';

interface Source {
  readonly type: string;
  start?(controller: Controller): void;
  pull(controller: Controller): void;
  cancel(reason: unknown): void;
}

class Controller {
  readonly stream: ByteStream;
  constructor(stream: ByteStream) {
    this.stream = stream;
  }
  /** What the queue still takes. With a high water mark of 0 that is nothing. */
  get desiredSize(): number {
    return 0;
  }
  enqueue(chunk: Uint8Array): void {
    this.stream.receive(String.fromCharCode(...chunk));
  }
  close(): void {
    this.stream.end('closed');
  }
  error(): void {
    this.stream.end('failed');
  }
}

/** A byte stream without a queue, as the `highWaterMark` of 0 asks for: it pulls when it is read. */
export class ByteStream {
  text = '';
  state: 'open' | 'closed' | 'failed' | 'cancelled' = 'open';
  /** The reader waits for a chunk. */
  isReading = false;
  allReady: Promise<void> | undefined;
  readonly problems: Array<string> = [];
  private readonly source: Source;
  private readonly controller: Controller;

  constructor(source: Source, strategy: {readonly highWaterMark: number}) {
    this.source = source;
    this.controller = new Controller(this);
    if (strategy.highWaterMark !== 0) this.problems.push('the stream has a queue');
    source.start?.(this.controller);
  }
  receive(text: string): void {
    if (this.state !== 'open') this.problems.push(`a chunk after it ${this.state}`);
    if (text === '') this.problems.push('an empty chunk');
    this.text += text;
    this.isReading = false;
  }
  end(state: 'closed' | 'failed'): void {
    if (this.state !== 'open') this.problems.push(`${state} after it ${this.state}`);
    this.state = state;
    this.isReading = false;
  }
  read(): void {
    if (this.state !== 'open' || this.isReading) return;
    this.isReading = true;
    world.event(() => this.source.pull(this.controller));
  }
  cancel(reason: unknown): void {
    if (this.state !== 'open') return;
    this.state = 'cancelled';
    this.isReading = false;
    world.event(() => this.source.cancel(reason));
  }
}

(globalThis as any).ReadableStream = ByteStream;
