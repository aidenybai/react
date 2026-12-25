/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * What the entries of `react-server-dom-webpack` find in their environment: the
 * runtime of webpack, whose chunks load when the model says so, and what tla-ts
 * leaves out of Node and of browsers. Import it after `src/World.ts`.
 */
/** @type {{modules: Record<string, any>, loading: Array<() => void>, failing: Array<(error: Error) => void>, requested: Array<string>}} */
export const webpack = {
  modules: {},
  /** The chunks that are loading, with what makes them ready. */
  loading: [],
  /** What makes them fail, in the same order. */
  failing: [],
  /** The scripts that the client asked for, by chunk id. */
  requested: [],
};

const requireModule = id => webpack.modules[id];
requireModule.u = id => `${id}.js`;

/** Messages are tasks of the event loop. */
class MessageChannel {
  constructor() {
    const port1 = {onmessage: null};
    this.port1 = port1;
    this.port2 = {
      postMessage(data) {
        setImmediate(() => port1.onmessage({data}));
      },
    };
  }
}

Object.assign(globalThis, {
  __webpack_require__: requireModule,
  __webpack_chunk_load__: id => {
    webpack.requested.push(requireModule.u(id));
    return new Promise((resolve, reject) => {
      webpack.loading.push(resolve);
      webpack.failing.push(reject);
    });
  },
  MessageChannel,
});
if (globalThis.Buffer === undefined) {
  globalThis.Buffer = {byteLength: text => new TextEncoder().encode(text).length};
}
