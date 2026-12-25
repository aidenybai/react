/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The arguments of a server function: `encodeReply` on the client and `decodeReply` on the server. */
import {world} from './World.ts';
import '../host/web.js';
import * as Client from '../.source/flight-client/packages/react-client/src/ReactFlightReplyClient.js';
import * as Server from '../.source/flight-server/packages/react-server/src/ReactFlightReplyServer.js';

export {Client, Server, world};

export interface Result {
  value: any;
  error: any;
  state: 'waiting' | 'value' | 'error' | 'twice';
}

const follow = (start: (resolve: (value: any) => void, reject: (error: any) => void) => void) => {
  const result: Result = {value: undefined, error: undefined, state: 'waiting'};
  const settle = (state: 'value' | 'error', value: unknown) => {
    result.state = result.state === 'waiting' ? state : 'twice';
    result[state] = value;
  };
  start(
    value => settle('value', value),
    error => settle('error', error),
  );
  world.settle();
  return result;
};

export const encode = (value: unknown, temporaryReferences?: unknown): Result =>
  follow((resolve, reject) => {
    // The package calls it in the executor of a promise, where a throw rejects.
    try {
      (Client.processReply as any)(value, '', temporaryReferences, resolve, reject);
    } catch (error) {
      reject(error);
    }
  });

export interface DecodeOptions {
  readonly manifest?: unknown;
  readonly temporaryReferences?: unknown;
  readonly arraySizeLimit?: number;
}

export const decode = (body: any, options: DecodeOptions = {}): Result => {
  let form = body;
  if (typeof body === 'string') {
    form = new FormData();
    form.append('0', body);
  }
  return follow((resolve, reject) => {
    const response = (Server.createResponse as any)(
      options.manifest ?? {},
      '',
      options.temporaryReferences,
      form,
      options.arraySizeLimit,
    );
    const root = (Server.getRoot as any)(response);
    (Server.close as any)(response);
    root.then(resolve, reject);
  });
};
