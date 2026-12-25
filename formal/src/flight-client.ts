/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The client of React Server Components for webpack on Node, with a bundler that loads chunks when the model says so. */
import {world} from './World.ts';
import '../host/web.js';
import * as Client from '../.source/flight-client/packages/react-client/src/ReactFlightClient.js';

export {Client, world};

interface Loading {
  readonly promise: Promise<void>;
  readonly resolve: () => void;
  readonly reject: (error: unknown) => void;
}

export const bundler = {
  /** The exports of each module, by id. */
  modules: {} as Record<string, unknown>,
  /** The chunks that a `load` waits for, by id. */
  chunks: {} as Record<string, Loading>,
};

const chunk = (id: string): Loading => {
  if (bundler.chunks[id] === undefined) {
    let resolve: () => void = () => {};
    let reject: (error: unknown) => void = () => {};
    const promise = new Promise<void>((onLoad, onError) => {
      resolve = onLoad;
      reject = onError;
    });
    bundler.chunks[id] = {promise, resolve, reject};
  }
  return bundler.chunks[id];
};

export const loadChunk = (id: string): void => chunk(id).resolve();
export const failChunk = (id: string, error: unknown): void => chunk(id).reject(error);

Object.assign(globalThis, {
  __webpack_require__: (id: string) => bundler.modules[id],
  __webpack_chunk_load__: (id: string) => chunk(id).promise,
});

export interface Response {
  /** Feeds the parser with a part of the wire format. */
  readonly write: (text: string) => void;
  readonly writeBytes: (bytes: Uint8Array) => void;
  readonly close: () => void;
  readonly fail: (error: unknown) => void;
  /** The value of a row, which is what a `$@` reference to it gives. */
  readonly row: (id: number) => any;
  readonly raw: any;
}

export const createResponse = (
  options: {
    readonly moduleMap?: unknown;
    readonly serverModuleMap?: unknown;
    readonly callServer?: unknown;
    readonly temporaryReferences?: unknown;
    readonly allowPartialStream?: boolean;
  } = {},
): Response => {
  const raw: any = (Client.createResponse as any)(
    options.moduleMap ?? null,
    options.serverModuleMap ?? null,
    null,
    options.callServer,
    undefined,
    undefined,
    options.temporaryReferences,
    options.allowPartialStream === true,
  );
  const stream: any = (Client.createStreamState as any)(raw, null);
  const encoder = new TextEncoder();
  const writeBytes = (bytes: Uint8Array): void => {
    (Client.processBinaryChunk as any)(raw, stream, bytes);
  };
  return {
    raw,
    writeBytes,
    write: text => writeBytes(encoder.encode(text)),
    close: () => (Client.close as any)(raw),
    fail: error => (Client.reportGlobalError as any)(raw, error),
    row: id => (Client.decodeModelString as any)(raw, {}, '', `$@${id.toString(16)}`),
  };
};
