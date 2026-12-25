/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** Import it before the runtime, which then runs while the document has no `<body>`. */
import {bodyAt, write} from './runtimeDocument.ts';

write(bodyAt);
