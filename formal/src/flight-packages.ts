/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The published packages of React Server Components in one process, for the
 * repros: the server with the `react-server` condition, and the client without.
 */
import {createRequire, registerHooks} from 'node:module';

process.env.NODE_ENV ??= 'production';
/** The modules of a bundler by id, and the chunks that it still loads. */
export const bundle: {
  readonly modules: Record<string, unknown>;
  readonly chunks: Record<string, Promise<unknown>>;
} = {modules: {}, chunks: {}};
Object.assign(globalThis, {
  __webpack_require__: Object.assign((id: string) => bundle.modules[id], {u: (id: string) => id}),
  __webpack_chunk_load__: (id: string) => bundle.chunks[id],
});
const require = createRequire(import.meta.url);

const load = (name: string, conditions: Array<string>): any => {
  const hooks = registerHooks({
    resolve: (specifier, context, nextResolve) =>
      nextResolve(specifier, {...context, conditions: [...context.conditions, ...conditions]}),
  });
  try {
    return require(name);
  } finally {
    hooks.deregister();
  }
};

export const server = load('react-server-dom-webpack/server.node', ['react-server']);
export const prerender = load('react-server-dom-webpack/static.node', ['react-server']);
export const client = load('react-server-dom-webpack/client.node', []);
/** The client of a browser, which has `encodeReply`. */
export const browser = load('react-server-dom-webpack/client.browser', []);

/** The maps of a bundler that has no modules. */
export const noModules = {moduleMap: {}, serverModuleMap: null, moduleLoading: null};
