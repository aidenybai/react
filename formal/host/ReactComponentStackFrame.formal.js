/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

const formatFrame = name => `\n    in ${name}`;

export const describeBuiltInComponentFrame = formatFrame;
export const describeDebugInfoFrame = formatFrame;
export function describeNativeComponentFrame(fn) {
  return formatFrame(fn?.displayName || fn?.name || 'Component');
}
export const describeClassComponentFrame = describeNativeComponentFrame;
export const describeFunctionComponentFrame = describeNativeComponentFrame;
export const describeUnknownElementTypeFrameInDEV = type =>
  formatFrame(String(type));
