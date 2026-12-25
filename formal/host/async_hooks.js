/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * `AsyncLocalStorage` whose `snapshot` is a plain function. tla-ts can't keep
 * the one of Node in a state: `repros/gaps/flight-snapshot.tla.ts`.
 */
import {AsyncLocalStorage as Storage} from 'node:async_hooks';

const storages = [];

export class AsyncLocalStorage {
  constructor() {
    this._storage = new Storage();
    storages.push(this);
  }
  run(store, callback, ...args) {
    return this._storage.run(store, callback, ...args);
  }
  getStore() {
    return this._storage.getStore();
  }
  static snapshot() {
    const stores = storages.map(storage => storage.getStore());
    return (callback, ...args) => {
      const runFrom = index =>
        index === stores.length
          ? callback(...args)
          : storages[index].run(stores[index], () => runFrom(index + 1));
      return runFrom(0);
    };
  }
}

export const AsyncResource = undefined;
