/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The events of `busboy` that `decodeReplyFromBusboy` listens to. The entries of
 * the body come in order, but the bytes of a file are read later, so fields
 * after it can come before its end. `finish` waits for the end of each file.
 */
type Listener = (...args: Array<any>) => void;

class Emitter {
  private readonly listeners: Record<string, Array<Listener>> = {};
  on(name: string, listener: Listener): this {
    (this.listeners[name] ??= []).push(listener);
    return this;
  }
  emit(name: string, ...args: Array<unknown>): void {
    (this.listeners[name] ?? []).forEach(listener => listener(...args));
  }
}

export class Busboy extends Emitter {
  /** The files that are still being read. */
  readonly files: Array<{
    readonly stream: Emitter;
    readonly bytes: Uint8Array;
    isStarted: boolean;
  }> = [];
  isDestroyed = false;

  field(name: string, value: string): void {
    this.emit('field', name, value, {});
  }
  file(name: string, file: {name: string; type: string; _bytes: Array<number>}, encoding = '7bit') {
    const stream = new Emitter();
    this.files.push({stream, bytes: new Uint8Array(file._bytes), isStarted: false});
    this.emit('file', name, stream, {filename: file.name, encoding, mimeType: file.type});
  }
  /** Reads the first file: its bytes in one step, and its end in the next. */
  readFile(): void {
    const file = this.files[0];
    if (file === undefined) return;
    if (!file.isStarted && file.bytes.length > 0) {
      file.isStarted = true;
      file.stream.emit('data', file.bytes);
      return;
    }
    this.files.shift();
    file.stream.emit('end');
  }
  /** An error of the connection or the body, or one that the listener found. */
  destroy(error: unknown): void {
    if (this.isDestroyed) return;
    this.isDestroyed = true;
    this.files.length = 0;
    queueMicrotask(() => this.emit('error', error));
  }
}
