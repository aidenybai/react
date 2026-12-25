/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The server and the client of React Server Components with the flags of the experimental release. */
import {world} from './World.ts';
import '../host/noFinalizationRegistry.js';
import '../host/web.js';
import * as Tee from '../.source/flight-client-experimental/packages/react-client/src/ReactFlightClientTee.js';
import * as Client from '../.source/flight-client-experimental/packages/react-client/src/ReactFlightClient.js';

import * as Server from '../.source/flight-server-experimental/packages/react-server/src/ReactFlightServer.js';
import * as React from '../.source/flight-server-experimental/packages/react/src/ReactServer.experimental.js';
import {Reader, type Seen} from './flight-reader.ts';

export {Client, React, Server, Tee, world};

export const createResponse = (): any =>
  (Client.createResponse as any)(
    null,
    null,
    null,
    undefined,
    undefined,
    undefined,
    undefined,
    false,
  );

/** A parser that feeds a response with the wire format. */
export const createWriter = (response: any) => {
  const stream = (Client.createStreamState as any)(response, null);
  const encoder = new TextEncoder();
  return (chunk: string | Uint8Array): void =>
    (Client.processBinaryChunk as any)(
      response,
      stream,
      typeof chunk === 'string' ? encoder.encode(chunk) : chunk,
    );
};

/**
 * A destination that a client reads as it is written, with room for one write
 * until `drain`. The client's reader copies the root.
 */
export class Connection {
  readonly reader = new Reader();
  readonly root: Seen;
  text = '';
  isEnded = false;
  private readonly response = createResponse();
  private readonly parse = createWriter(this.response);

  private readonly request: any;
  /** How many more writes there is room for. */
  private room: number;

  constructor(request: any, room: number) {
    this.request = request;
    this.room = room;
    this.root = this.reader.read((Client.getRoot as any)(this.response));
  }
  /** Gives it room for some more writes. Call it in an event. */
  readonly drain = (room: number): void => {
    this.room = room;
    if (!this.isEnded && this.request.destination === null)
      (Server.startFlowing as any)(this.request, this);
  };
  write(chunk: string | Uint8Array): boolean {
    this.text += typeof chunk === 'string' ? chunk : `<${chunk.join(' ')}>`;
    this.parse(chunk);
    return --this.room > 0;
  }
  end(): void {
    this.isEnded = true;
    (Client.close as any)(this.response);
  }
  destroy(error: unknown): void {
    this.isEnded = true;
    (Client.reportGlobalError as any)(this.response, error);
  }
}

export const createRequest = (model: unknown): any =>
  (Server.createRequest as any)(model, {}, () => 'digest');

export const createPrerender = (
  model: unknown,
  onAllReady: () => void,
  onFatalError: () => void,
): any =>
  (Server.createPrerenderRequest as any)(model, {}, onAllReady, onFatalError, () => 'digest');

/** A client in the same process, which gets the values without the bytes. */
export const attachTee = (request: any) => {
  const tee = (Tee.createTee as any)(createResponse());
  (Server.attachTee as any)(request, tee);
  const reader = new Reader();
  const root: Seen = reader.read((Tee.createFromTee as any)(tee, (task: () => void) => task()));
  return {reader, root, tee};
};
