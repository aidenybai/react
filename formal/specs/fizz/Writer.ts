/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** A stream config with a destination that checks each byte that it gets. */
const encode = (text: string): Array<number> => [...new TextEncoder().encode(text)];

export class Writer {
  /** How many chunks it was given. */
  count = 0;
  given = 0;
  sent = 0;
  /** The first and the last byte of each write of this step. */
  writes: Array<[number, number]> = [];
  readonly problems: Array<string> = [];
  /** The bytes that the writer has and the destination doesn't, as text. */
  private held = '';
  private readonly view: number;
  private readonly config: any;
  private readonly destination: any;

  constructor(config: any, view: number) {
    this.config = config;
    this.view = view;
    const write = (chunk: string | Uint8Array): boolean => {
      const bytes = typeof chunk === 'string' ? encode(chunk) : [...chunk];
      if (bytes.length === 0) this.problems.push('an empty write');
      const text = String.fromCharCode(...bytes);
      if (!this.held.startsWith(text)) this.problems.push('other bytes than it was given');
      this.held = this.held.slice(text.length);
      this.writes.push([this.sent + 1, this.sent + bytes.length]);
      this.sent += bytes.length;
      return true;
    };
    this.destination = {write, enqueue: write};
    config.beginWriting(this.destination);
  }

  /** Writes a chunk that the config makes of `text`, as a string or as bytes. */
  write(text: string, isPrecomputed: boolean): void {
    this.count++;
    this.writes = [];
    const bytes = encode(text);
    this.held += String.fromCharCode(...bytes);
    this.given += bytes.length;
    this.config.writeChunk(
      this.destination,
      isPrecomputed ? this.config.stringToPrecomputedChunk(text) : this.config.stringToChunk(text),
    );
  }

  complete(): void {
    this.writes = [];
    this.config.completeWriting(this.destination);
    if (this.held !== '') this.problems.push('bytes are left');
    this.config.beginWriting(this.destination);
  }

  get contract() {
    return {
      view: this.view,
      given: this.given,
      sent: this.sent,
      writes: this.writes.map(write => [...write]),
    };
  }
}
