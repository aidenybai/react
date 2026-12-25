/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The server of React Server Components for webpack on Node, with a destination that has room when the model says so. */
import {world} from './World.ts';
import '../host/web.js';
import * as Server from '../.source/flight-server/packages/react-server/src/ReactFlightServer.js';
import * as React from '../.source/flight-server/packages/react/src/ReactServer.js';
import * as References from '../.source/flight-server/packages/react-server-dom-webpack/src/ReactFlightWebpackReferences.js';

export {React, References, Server, world};

export class Destination {
  /** What was written, in order. A typed array is a chunk of its own. */
  readonly chunks: Array<string | Uint8Array> = [];
  /** How many more writes there is room for. The write that takes the last place returns false, as in Node. */
  room: number;
  isEnded = false;
  /** The number of times that the server ended or destroyed it. */
  ends = 0;
  error: unknown = undefined;

  constructor(room: number = Infinity) {
    this.room = room;
  }
  write(chunk: string | Uint8Array): boolean {
    if (this.isEnded) throw new Error('write after end');
    this.chunks.push(chunk);
    this.room--;
    return this.room > 0;
  }
  end(): void {
    this.isEnded = true;
    this.ends++;
  }
  destroy(error: unknown): void {
    this.isEnded = true;
    this.ends++;
    this.error = error;
  }
  get text(): string {
    return this.chunks
      .map(chunk => (typeof chunk === 'string' ? chunk : `<${chunk.join(' ')}>`))
      .join('');
  }
  get bytes(): Uint8Array {
    const encoder = new TextEncoder();
    return new Uint8Array(
      this.chunks.flatMap(chunk => [
        ...(typeof chunk === 'string' ? encoder.encode(chunk) : chunk),
      ]),
    );
  }
}

export interface RequestOptions {
  readonly manifest?: unknown;
  readonly identifierPrefix?: string;
  readonly temporaryReferences?: unknown;
  readonly onError?: (error: unknown) => string | void;
  /** `prerender` in place of `renderToPipeableStream`. */
  readonly onAllReady?: () => void;
  readonly onFatalError?: (error: unknown) => void;
}

/** What `renderToPipeableStream`, or `prerender`, of the package does. */
export const createRequest = (model: unknown, options: RequestOptions = {}): any => {
  const {manifest = {}, onError = () => {}, identifierPrefix, temporaryReferences} = options;
  const request =
    options.onAllReady === undefined
      ? (Server.createRequest as any)(
          model,
          manifest,
          onError,
          identifierPrefix,
          temporaryReferences,
        )
      : (Server.createPrerenderRequest as any)(
          model,
          manifest,
          options.onAllReady,
          options.onFatalError ?? (() => {}),
          onError,
          identifierPrefix,
          temporaryReferences,
        );
  (Server.startWork as any)(request);
  return request;
};

export const pipe = (request: any, destination: Destination): void =>
  (Server.startFlowing as any)(request, destination);

export const abort = (request: any, reason?: unknown): void =>
  (Server.abort as any)(request, reason);

/** What the server sends for a model that is complete, in one go. */
export const render = (model: unknown, options: RequestOptions = {}): Destination => {
  const destination = new Destination();
  world.event(() => pipe(createRequest(model, options), destination));
  world.settle();
  return destination;
};
