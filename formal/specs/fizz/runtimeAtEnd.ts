/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** Import it before the runtime, which then runs once the whole document is there. */
import {finish, settle, write} from './runtimeDocument.ts';

settle('styled', 'ready');
settle('plain', 'failed');
write();
finish();
