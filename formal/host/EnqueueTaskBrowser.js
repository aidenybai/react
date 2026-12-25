/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * `shared/enqueueTask.js`, which `act` uses, on Node. The original finds `setImmediate` through a name
 * made with `Math.random`, which stops a check: `repros/gaps/reconciler-random-name.tla.ts`.
 */
export default function enqueueTask(task) {
  setImmediate(task);
}
