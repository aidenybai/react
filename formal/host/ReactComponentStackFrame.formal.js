/**
 * Minimal V8 Stack-Formatting Host Boundary (`shared/ReactComponentStackFrame`)
 *
 * `packages/shared/ReactComponentStackFrame.js` throws a dummy `Error()` and parses
 * V8's `error.stack` to format diagnostic component stack strings for `onCaughtError`.
 * `tla-ts` intentionally refuses to synthesize V8 frame positions for `Error.stack`.
 * This thin host shim provides deterministic diagnostic strings so 100% of React's
 * real `ReactFiberThrow.js`, `ReactFiberUnwindWork.js`, and ErrorBoundary logic runs
 * unmodified inside `tla-ts`.
 */

export function describeBuiltInComponentFrame(name) {
  return "\n    in " + name;
}

export function describeDebugInfoFrame(name) {
  return "\n    in " + name;
}

export function describeNativeComponentFrame(fn) {
  const name = fn && (fn.displayName || fn.name) ? fn.displayName || fn.name : "Component";
  return "\n    in " + name;
}

export function describeClassComponentFrame(ctor) {
  return describeNativeComponentFrame(ctor);
}

export function describeFunctionComponentFrame(fn) {
  return describeNativeComponentFrame(fn);
}

export function describeUnknownElementTypeFrameInDEV(type) {
  return "\n    in " + String(type);
}
