/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The web APIs that Flight needs and tla-ts leaves out, with the behaviour that
 * Flight can see: `TextDecoder`, `ReadableStream`, `FormData`, `Blob` and `File`.
 * `src/web.test.ts` compares them with those of Node.
 */

/** Decodes UTF-8, also when a character is split between two chunks. Malformed input isn't supported. */
export class TextDecoder {
  constructor(encoding, options) {
    this.ignoreBOM = options !== undefined && options.ignoreBOM === true;
    this.pending = [];
    this.hasStarted = false;
  }
  decode(bytes, options) {
    const input = bytes === undefined ? [] : bytes;
    let text = '';
    for (let i = 0; i < input.length; i++) {
      const byte = input[i];
      if (this.pending.length === 0 && byte < 128) {
        text += String.fromCharCode(byte);
        continue;
      }
      this.pending.push(byte);
      const first = this.pending[0];
      const length = first >= 240 ? 4 : first >= 224 ? 3 : 2;
      if (this.pending.length < length) continue;
      let code = first & (255 >> (length + 1));
      for (let j = 1; j < length; j++) code = code * 64 + (this.pending[j] & 63);
      this.pending = [];
      if (code !== 0xfeff || this.ignoreBOM || this.hasStarted || text !== '')
        text += String.fromCodePoint(code);
      // Only the first one is a mark.
      this.hasStarted = true;
    }
    if (options !== undefined && options.stream === true) {
      this.hasStarted = this.hasStarted || text !== '';
    } else {
      if (this.pending.length > 0) text += '\ufffd';
      this.pending = [];
      this.hasStarted = false;
    }
    return text;
  }
}

/** Default and byte streams with one reader. A byte stream copies what it gets and leaves the buffer empty. */
export class ReadableStream {
  constructor(source, strategy) {
    this._queue = [];
    this._requests = [];
    this._state = 'readable';
    this._error = undefined;
    this._source = source === undefined ? {} : source;
    this._isBytes = this._source.type === 'bytes';
    this.locked = false;
    const stream = this;
    const assertOpen = () => {
      if (stream._state !== 'readable' || stream._isClosing === true)
        throw new TypeError('Invalid state: Controller is already closed');
    };
    this._isClosing = false;
    this._controller = {
      desiredSize: 0,
      enqueue(value) {
        assertOpen();
        if (stream._isBytes && value.byteLength === 0)
          throw new TypeError('Invalid state: chunk ArrayBuffer is zero-length or detached');
        const request = stream._requests.shift();
        if (request !== undefined) request.resolve({done: false, value});
        else stream._queue.push(value);
      },
      close() {
        assertOpen();
        stream._isClosing = true;
        stream._finish();
      },
      error(error) {
        if (stream._state !== 'readable') return;
        stream._state = 'errored';
        stream._error = error;
        stream._queue = [];
        const requests = stream._requests;
        stream._requests = [];
        requests.forEach(request => request.reject(error));
      },
    };
    if (this._source.start !== undefined) this._source.start(this._controller);
  }
  _finish() {
    if (!this._isClosing || this._queue.length > 0) return;
    this._state = 'closed';
    const requests = this._requests;
    this._requests = [];
    requests.forEach(request => request.resolve({done: true, value: undefined}));
  }
  _read() {
    const stream = this;
    if (stream._queue.length > 0) {
      const value = stream._queue.shift();
      stream._finish();
      return Promise.resolve({done: false, value});
    }
    if (stream._state === 'closed') return Promise.resolve({done: true, value: undefined});
    if (stream._state === 'errored') return Promise.reject(stream._error);
    return new Promise((resolve, reject) => {
      stream._requests.push({resolve, reject});
      if (stream._source.pull !== undefined) stream._source.pull(stream._controller);
    });
  }
  cancel(reason) {
    if (this._state === 'errored') return Promise.reject(this._error);
    if (this._state === 'closed') return Promise.resolve(undefined);
    this._queue = [];
    this._isClosing = true;
    this._finish();
    return Promise.resolve(
      this._source.cancel === undefined ? undefined : this._source.cancel(reason),
    ).then(() => undefined);
  }
  getReader(options) {
    if (options !== undefined && options.mode === 'byob' && !this._isBytes)
      throw new TypeError('The stream is not a byte stream');
    if (this.locked) throw new TypeError('Invalid state: ReadableStream is locked');
    this.locked = true;
    const stream = this;
    return {
      read: () => stream._read(),
      releaseLock() {
        stream.locked = false;
      },
      cancel: reason => stream.cancel(reason),
    };
  }
}

/** Bytes that are read later, as those of a file are. */
export class Blob {
  constructor(parts, options) {
    const bytes = [];
    const add = part => {
      if (typeof part === 'string') bytes.push(...new TextEncoder().encode(part));
      else if (part instanceof Blob) bytes.push(...part._bytes);
      else if (part instanceof ArrayBuffer) bytes.push(...new Uint8Array(part));
      else bytes.push(...new Uint8Array(part.buffer, part.byteOffset, part.byteLength));
    };
    (parts === undefined ? [] : parts).forEach(add);
    this._bytes = bytes;
    this.size = bytes.length;
    this.type = options === undefined || options.type === undefined ? '' : options.type;
  }
  arrayBuffer() {
    return Promise.resolve(new Uint8Array(this._bytes).buffer);
  }
  stream() {
    const bytes = this._bytes;
    return new ReadableStream({
      type: 'bytes',
      start(controller) {
        if (bytes.length > 0) controller.enqueue(new Uint8Array(bytes));
        controller.close();
      },
    });
  }
}

export class File extends Blob {
  constructor(parts, name, options) {
    super(parts, options);
    this.name = name;
  }
}

export class FormData {
  constructor() {
    this._entries = [];
  }
  append(name, value, filename) {
    const entry =
      value instanceof Blob && (filename !== undefined || !(value instanceof File))
        ? new File([value], filename === undefined ? 'blob' : filename, {type: value.type})
        : value instanceof Blob
        ? value
        : String(value);
    this._entries.push([String(name), entry]);
  }
  set(name, value) {
    const index = this._entries.findIndex(entry => entry[0] === name);
    if (index === -1) {
      this.append(name, value);
      return;
    }
    const added = new FormData();
    added.append(name, value);
    this._entries = this._entries.filter((entry, i) => i <= index || entry[0] !== name);
    this._entries[index] = added._entries[0];
  }
  get(name) {
    const found = this._entries.find(entry => entry[0] === name);
    return found === undefined ? null : found[1];
  }
  getAll(name) {
    return this._entries.filter(entry => entry[0] === name).map(entry => entry[1]);
  }
  has(name) {
    return this._entries.some(entry => entry[0] === name);
  }
  delete(name) {
    this._entries = this._entries.filter(entry => entry[0] !== name);
  }
  forEach(callback) {
    this._entries.forEach(([name, value]) => callback(value, name, this));
  }
  entries() {
    return this._entries.map(([name, value]) => [name, value])[Symbol.iterator]();
  }
  [Symbol.iterator]() {
    return this.entries();
  }
}

Object.assign(globalThis, {TextDecoder, ReadableStream, Blob, File, FormData});
