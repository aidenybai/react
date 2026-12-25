/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** Each kind of value and of failure that a server can send, in each place that a value can be. */
import {React, References} from './flight-server.ts';

const {createElement} = React as any;
const reject = (message: string) => {
  const promise = Promise.reject(new Error(message));
  promise.catch(() => {});
  return promise;
};
const once = (outcome: () => Promise<any>) => ({
  [Symbol.asyncIterator]: () => ({next: outcome}),
});
class Point {
  readonly x = 1;
}
const clientReference = (References.registerClientReference as any)(() => {}, 'module', 'name');
export const manifest = {module: {id: 'module', chunks: [], name: 'name'}};

export const kinds = {
  object: () => ({a: {b: 1}}),
  text: () => 'long '.repeat(256),
  bytes: () => new Uint8Array([1, 2]),
  symbol: () => Symbol.for('known'),
  module: () => clientReference,
  // The client gets an error in the place of these.
  noModule: () => (References.registerClientReference as any)(() => {}, 'unknown', 'name'),
  instance: () => new Point(),
  function: () => () => {},
  component: () =>
    createElement(() => {
      throw new Error('component');
    }, null),
  rejected: () => reject('rejected'),
  // Sources that fail before they give something.
  failingIterable: () => once(() => reject('next')),
  failingEnd: () => once(() => Promise.resolve({done: true, value: new Point()})),
  failingStream: () =>
    new ReadableStream({
      start(controller) {
        controller.error(new Error('stream'));
      },
    }),
  byteStream: () =>
    new ReadableStream({
      type: 'bytes',
      start(controller: any) {
        controller.enqueue(new Uint8Array([1, 2]));
        controller.close();
      },
    } as any),
  blob: () => new Blob(['blob']),
};
export const places = {
  prop: (value: unknown) => value,
  result: (value: unknown) => createElement(() => value, null),
  promise: (value: unknown) => Promise.resolve([value]),
  item: (value: unknown) => {
    const items = [value, 'next'];
    return {
      [Symbol.asyncIterator]: () => ({
        next: () =>
          Promise.resolve(
            items.length > 0 ? {done: false, value: items.shift()} : {done: true, value: undefined},
          ),
      }),
    };
  },
  streamItem: (value: unknown) =>
    new ReadableStream({
      start(controller) {
        controller.enqueue(value);
        controller.close();
      },
    }),
  map: (value: unknown) => new Map([['key', value]]),
};
