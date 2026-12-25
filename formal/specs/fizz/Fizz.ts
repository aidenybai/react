/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** Fizz of the `fizz-text` build, as in the stable releases. */
import '../../src/World.ts';
import * as ReactModule from '../../.source/fizz-text/packages/react/src/ReactClient.js';
import * as ServerModule from '../../.source/fizz-text/packages/react-server/src/ReactFizzServer.js';
import * as ConfigModule from '../../.source/fizz-text/packages/react-dom-bindings/src/server/ReactFizzConfigDOM.js';
import {createFizz} from './createFizz.ts';

export {world} from '../../src/World.ts';
export {Deferred, type RenderOptions} from './createFizz.ts';
export const {React, Server, Config, h, Await, Throw, Render} = createFizz(
  ReactModule,
  ServerModule,
  ConfigModule,
);
export type Render = InstanceType<typeof Render>;
