/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The part of Node's `Readable` that Flight uses: a source with `read`, and one
 * reader that listens to `data`. `src/web.test.ts` compares it with the one of Node.
 */
export class Readable {
  constructor(options) {
    this._options = options;
    this._queue = [];
    this._listeners = {data: [], end: [], error: [], close: []};
    this._hasEnded = false;
    this._isScheduled = false;
    this.destroyed = false;
  }
  on(name, listener) {
    this._listeners[name].push(listener);
    if (name === 'data') this._schedule();
    return this;
  }
  _emit(name, value) {
    this._listeners[name].forEach(listener => listener(value));
  }
  push(chunk) {
    if (chunk === null) this._hasEnded = true;
    else this._queue.push(chunk);
    this._schedule();
    return this._queue.length === 0;
  }
  destroy(error) {
    if (this.destroyed) return;
    this.destroyed = true;
    queueMicrotask(() => {
      if (error !== undefined && error !== null) this._emit('error', error);
      this._emit('close');
    });
  }
  _schedule() {
    if (this._isScheduled || this._listeners.data.length === 0) return;
    this._isScheduled = true;
    queueMicrotask(() => {
      this._isScheduled = false;
      this._flow();
    });
  }
  _flow() {
    if (this.destroyed) return;
    if (this._queue.length === 0 && !this._hasEnded) this._options.read.call(this);
    const chunks = this._queue;
    this._queue = [];
    chunks.forEach(chunk => this._emit('data', chunk));
    if (this._hasEnded) {
      this.destroyed = true;
      this._emit('end');
      this._emit('close');
    } else if (chunks.length > 0) {
      this._schedule();
    }
  }
}
