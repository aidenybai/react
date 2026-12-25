/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The server and the client of React Server Components, one after the other. */
import {createResponse} from './flight-client.ts';
import {render, world, type RequestOptions} from './flight-server.ts';

export {isSame, Reader, type Seen} from './flight-reader.ts';

/** Sends a model, with the bytes cut into pieces at the given places, and gives what the client reads. */
export const send = (
  model: unknown,
  cuts: ReadonlyArray<number> = [],
  options: RequestOptions = {},
): {value: unknown; error: unknown; isSettled: boolean} => {
  const {bytes} = render(model, options);
  const response = createResponse();
  const result = {value: undefined as unknown, error: undefined as unknown, isSettled: false};
  response.row(0).then(
    (value: unknown) => Object.assign(result, {value, isSettled: true}),
    (error: unknown) => Object.assign(result, {error, isSettled: true}),
  );
  let start = 0;
  for (const cut of [...cuts, bytes.length]) {
    const end = Math.min(cut, bytes.length);
    if (end > start) response.writeBytes(bytes.slice(start, end));
    start = end;
  }
  response.close();
  world.settle();
  return result;
};
