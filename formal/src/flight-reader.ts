/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** Reads and compares what comes out of a response or a reply. */
/** Whether two values are the same for a reader: types, contents, and which objects are shared. */
export const isSame = (a: any, b: any, seen: Array<[unknown, unknown]> = []): boolean => {
  if (typeof a !== 'object' || a === null) return Object.is(a, b);
  if (typeof b !== 'object' || b === null) return false;
  // One object must not become two, and two must not become one.
  const known = seen.find(([left, right]) => left === a || right === b);
  if (known !== undefined) return known[0] === a && known[1] === b;
  seen.push([a, b]);
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  if (a instanceof Date) return Object.is(a.getTime(), b.getTime());
  if (a instanceof ArrayBuffer) return isSame([...new Uint8Array(a)], [...new Uint8Array(b)]);
  if (a instanceof Map || a instanceof Set) {
    const [left, right] = [[...a], [...b]];
    return (
      left.length === right.length &&
      left.every((item, index) =>
        a instanceof Map
          ? isSame(item[0], right[index][0], seen) && isSame(item[1], right[index][1], seen)
          : isSame(item, right[index], seen),
      )
    );
  }
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    (!Array.isArray(a) || a.length === b.length) &&
    keys.every(key => Object.hasOwn(b, key) && isSame(a[key], b[key], seen))
  );
};

/** What a reader has got so far of a promise, a stream or an iterable. */
export interface Seen {
  state: 'waiting' | 'value' | 'error';
  readonly items: Array<unknown>;
  /** What a promise gave, or an iterable as its last value. */
  value: unknown;
}

/** Reads all that is in a value. The copy that it gives has a `Seen` for each thing that comes later. */
export class Reader {
  /** How many of them wait. */
  waiting = 0;
  /** Each object with its copy, so that shared objects stay shared. */
  private readonly copies: Array<readonly [object, unknown]> = [];

  read(value: any): any {
    if (typeof value !== 'object' || value === null || ArrayBuffer.isView(value)) return value;
    const known = this.copies.find(([original]) => original === value);
    if (known !== undefined) return known[1];
    const copy = this.copy(value);
    this.copies.push([value, copy]);
    return copy;
  }

  private copy(value: any): any {
    if (value instanceof Date || value instanceof FormData || value instanceof ArrayBuffer)
      return value;
    if (value instanceof Blob) return {type: value.type, bytes: this.read(value.arrayBuffer())};
    if (value.$$typeof === Symbol.for('react.lazy')) {
      try {
        return this.read(value._init(value._payload));
      } catch (error: any) {
        return this.read(typeof error?.then === 'function' ? error : Promise.reject(error));
      }
    }
    if (typeof value.then === 'function') {
      const seen: Seen = {state: 'waiting', items: [], value: undefined};
      this.waiting++;
      value.then(
        (result: unknown) => this.end(seen, 'value', this.read(result)),
        (error: unknown) => this.end(seen, 'error', error),
      );
      return seen;
    }
    if (value instanceof ReadableStream) {
      const reader = value.getReader();
      return this.readItems(() => reader.read());
    }
    if (Symbol.asyncIterator in value) {
      const iterator = value[Symbol.asyncIterator]();
      return this.readItems(() => iterator.next());
    }
    if (value instanceof Map)
      return new Map([...value].map(([key, item]) => [key, this.read(item)] as const));
    if (value instanceof Set) return new Set([...value].map(item => this.read(item)));
    if (Array.isArray(value)) return value.map(item => this.read(item));
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, this.read(item)]));
  }

  private end(seen: Seen, state: 'value' | 'error', value: unknown): void {
    this.waiting--;
    seen.state = state;
    seen.value = value;
  }

  private readItems(next: () => PromiseLike<any>): Seen {
    const seen: Seen = {state: 'waiting', items: [], value: undefined};
    this.waiting++;
    const step = (): void => {
      next().then(
        ({done, value}: {done: boolean; value: unknown}) => {
          if (done) {
            this.end(seen, 'value', this.read(value));
          } else {
            seen.items.push(this.read(value));
            step();
          }
        },
        (error: unknown) => this.end(seen, 'error', error),
      );
    };
    step();
    return seen;
  }
}
