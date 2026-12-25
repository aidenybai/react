/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The models that a client reads through a tee, and through the bytes. */
import {React} from './flight-experimental.ts';

const {createElement} = React as any;
const fail = (): never => {
  throw new Error('failed');
};
const shared = {x: 1};
const text = 'é€𝄞 and some more text '.repeat(50);

/** Whether nobody has cancelled the stream. */
let isOpen = true;
/** `later` is a promise that is settled by an event. */
export const models = {
  values: () => ['$', undefined, null, -0, NaN, 5n, new Date(0), Symbol.for('a'), {u: undefined}],
  collections: () => ({map: new Map([[shared, new Set([shared])]]), shared}),
  bytes: () => [new Uint8Array([1, 2]), text, new Int16Array([3, 4]).buffer],
  promises: (later: unknown) => ({later, twice: later, now: Promise.resolve(shared), shared}),
  components: (later: unknown) =>
    createElement('ul', null, [
      createElement(() => createElement('li', null, 'a'), {key: 'a'}),
      createElement(() => (React as any).use(later) && 'b', {key: 'b'}),
      createElement(fail, {key: 'c'}),
    ]),
  iterables: (later: unknown) => ({
    list: [1, shared][Symbol.iterator](),
    async: (async function* () {
      yield shared;
      yield await later;
      return 'end';
    })(),
    stream: new ReadableStream({
      start(controller) {
        controller.enqueue('chunk');
        (later as Promise<unknown>).then(
          () => isOpen && controller.close(),
          error => isOpen && controller.error(error),
        );
      },
      cancel() {
        isOpen = false;
      },
    }),
  }),
  // The rows of what is in an object are there when the object itself fails.
  failure: () => ({
    a: Promise.resolve({
      before: [createElement(() => 'inside', null), shared],
      get bad() {
        return fail();
      },
    }),
    b: shared,
  }),
};

/** A model whose promise is settled from outside, in a request. */
export const start = <T>(name: keyof typeof models, create: (model: unknown) => T) => {
  const settle: Partial<Record<'value' | 'error', () => void>> = {};
  const later = new Promise((resolve, reject) => {
    settle.value = () => resolve(shared);
    settle.error = () => reject(new Error('rejected'));
  });
  later.catch(() => {});
  return {request: create(models[name](later)), settle};
};
