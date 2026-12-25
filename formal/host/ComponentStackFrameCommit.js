/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * `shared/ReactComponentStackFrame.js` without the line of each component. The
 * original calls the component and compares the stacks of two errors, and
 * tla-ts can't tell the positions that V8 gives those frames.
 */
export const describeBuiltInComponentFrame = name => `\n    at ${name} (<anonymous>)`;

export const describeDebugInfoFrame = (name, env) =>
  describeBuiltInComponentFrame(name + (env ? ` [${env}]` : ''));

const describeComponent = type => {
  const name = type ? type.displayName || type.name : '';
  return name ? describeBuiltInComponentFrame(name) : '';
};
export const describeNativeComponentFrame = describeComponent;
export const describeClassComponentFrame = describeComponent;
export const describeFunctionComponentFrame = describeComponent;
