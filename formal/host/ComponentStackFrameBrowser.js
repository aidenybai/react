/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * `ReactComponentStackFrame.js` without the native frames of the engine. The original throws in the
 * component again and reads `Error.stack`, which tla-ts can't write:
 * `repros/gaps/reconciler-stack-in-render.tla.ts`. So no spec shows anything about component stacks.
 */
export const describeBuiltInComponentFrame = name => `\n    at ${name}`;

export const describeDebugInfoFrame = (name, env) =>
  describeBuiltInComponentFrame(name + (env ? ` [${env}]` : ''));

export const describeFunctionComponentFrame = fn =>
  describeBuiltInComponentFrame(fn ? fn.displayName || fn.name || '' : '');

export const describeClassComponentFrame = describeFunctionComponentFrame;

export const describeNativeComponentFrame = describeFunctionComponentFrame;
