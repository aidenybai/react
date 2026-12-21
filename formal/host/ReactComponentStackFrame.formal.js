/**
 * Minimal V8 Stack-Formatting Host Boundary (`shared/ReactComponentStackFrame`)
 *
 * `packages/shared/ReactComponentStackFrame.js` throws a dummy `Error()` and
 * parses V8's `error.stack` to format diagnostic strings for `onCaughtError`.
 * `tla-ts` intentionally refuses to synthesize V8 frame positions. Providing
 * deterministic strings here lets 100% of React's real `ReactFiberThrow.js`,
 * `ReactFiberUnwindWork.js`, and ErrorBoundary code paths execute unmodified.
 */

const formatFrame = (name) => `\n    in ${name}`;

export const describeBuiltInComponentFrame = formatFrame;
export const describeDebugInfoFrame = formatFrame;
export function describeNativeComponentFrame(fn) {
  return formatFrame(fn?.displayName || fn?.name || "Component");
}
export const describeClassComponentFrame = describeNativeComponentFrame;
export const describeFunctionComponentFrame = describeNativeComponentFrame;
export const describeUnknownElementTypeFrameInDEV = (type) => formatFrame(String(type));
