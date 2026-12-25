/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The part of Node's `stream` that Fizz uses, for readers that take chunks one by one. A `Readable` calls
 * `read` when its reader wants more and nothing is buffered, and `push` says whether it wants more.
 * It leaves out the high water mark, encodings and `destroy` by the reader.
 */
export class Readable {
  constructor(options) {
    this._options = options;
    this._chunks = [];
    this.isReading = false;
    this.readableEnded = false;
    this.destroyed = false;
    /** What a stream of Node would throw. */
    this.problems = [];
  }
  push(chunk) {
    if (this.readableEnded || this.destroyed) this.problems.push('push after the end');
    else if (chunk === null) this.readableEnded = true;
    else this._chunks.push(chunk);
    this.isReading = false;
    // One chunk is enough for a reader that takes them one by one.
    return false;
  }
  destroy(error) {
    this.destroyed = true;
    this.errored = error;
    return this;
  }
  /** What a reader does. Gives the chunks that are there. */
  take() {
    if (this._chunks.length === 0 && !this.readableEnded && !this.destroyed && !this.isReading) {
      this.isReading = true;
      this._options.read.call(this);
    }
    return this._chunks.splice(0);
  }
}
/** React only names it in types. */
export class Writable {}
export default {Readable, Writable};
