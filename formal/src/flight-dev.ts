/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/**
 * The server and the client of React Server Components in development, with a channel for debug info if the app has one.
 * Import `host/noFinalizationRegistry.js` or `host/neverCollects.js` before it.
 */
import {world} from './World.ts';
import '../host/web.js';
import {calls} from '../host/dev.js';
import {Reader, type Seen} from './flight-reader.ts';
import * as Server from '../.source/flight-server-dev/packages/react-server/src/ReactFlightServer.js';
import * as React from '../.source/flight-server-dev/packages/react/src/ReactServer.js';
import * as Client from '../.source/flight-client-dev/packages/react-client/src/ReactFlightClient.js';

export {calls, React, Server, world};

export class Session {
  readonly request: any;
  readonly reader = new Reader();
  readonly root: Seen;
  /** What the client gets, before the reader copies it. */
  readonly raw: any;
  isEnded = false;
  private readonly response: any;
  private open: number;
  /** How many more writes there is room for on each stream. */
  private readonly rooms = {main: 0, debug: 0};
  private readonly arriving: Array<() => void> = [];
  private readonly streams: Record<'main' | 'debug', any>;
  private readonly hasChannel: boolean;

  constructor(model: unknown, hasChannel: boolean) {
    this.hasChannel = hasChannel;
    this.open = hasChannel ? 2 : 1;
    const request = (Server.createRequest as any)(
      model,
      {},
      () => 'digest',
      undefined,
      undefined,
      undefined,
      'Server',
      () => true,
      hasChannel,
    );
    this.request = request;
    const ask = (message: string): void => {
      // The client's message arrives in a later task.
      setImmediate(() => (Server.resolveDebugMessage as any)(request, message));
    };
    this.response = (Client.createResponse as any)(
      null,
      null,
      null,
      undefined,
      undefined,
      undefined,
      undefined,
      false,
      undefined,
      true,
      'Client',
      undefined,
      undefined,
      hasChannel ? {hasReadable: true, callback: ask} : undefined,
    );
    this.streams = {main: this.createStream('main'), debug: this.createStream('debug')};
    this.raw = (Client.getRoot as any)(this.response);
    this.root = this.reader.read(this.raw);
    (Server.startWork as any)(request);
  }

  private createStream(name: 'main' | 'debug'): any {
    const state = (Client.createStreamState as any)(this.response, null);
    const encoder = new TextEncoder();
    const end = (): void => {
      if (name === 'main') (Client.resolveLedgerTotals as any)(this.response);
      if (--this.open > 0) return;
      this.isEnded = true;
      (Client.close as any)(this.response);
    };
    return {
      write: (chunk: string | Uint8Array): boolean => {
        const bytes = typeof chunk === 'string' ? encoder.encode(chunk) : chunk.slice();
        this.arriving.push(() => (Client.processBinaryChunk as any)(this.response, state, bytes));
        return --this.rooms[name] > 0;
      },
      end: () => void this.arriving.push(end),
      destroy: () => void this.arriving.push(end),
    };
  }

  /**
   * The client reads what was written. Call it outside of a render: a log that is
   * replayed in the context of a request belongs to that request, too.
   */
  receive(): void {
    for (let read = this.arriving.shift(); read !== undefined; read = this.arriving.shift()) read();
  }

  /** Gives a stream room for some more writes. Call it in an event. */
  drain(name: 'main' | 'debug', room: number): void {
    this.rooms[name] = room;
    if (this.isEnded) return;
    if (name === 'main') {
      if (this.request.destination === null)
        (Server.startFlowing as any)(this.request, this.streams.main);
    } else if (this.hasChannel && this.request.debugDestination === null)
      (Server.startFlowingDebug as any)(this.request, this.streams.debug);
  }
}
