/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** What the entries of the inline scripts need when they load. Import it before them. */
const globals = globalThis as any;
globals.window = globals;
/** The shell is painted at once. */
globals.requestAnimationFrame = (run: () => void) => run();
