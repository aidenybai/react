/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The globals of edge runtimes that React looks for. */
import {AsyncLocalStorage} from './async_hooks.js';

globalThis.AsyncLocalStorage = AsyncLocalStorage;
