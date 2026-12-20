/**
 * Layer 3 — Shared Error Boundary Throw & Stack Unwinding
 *
 * Imports Layers 0 & 1:
 *   - ../core/lanes.ts
 *   - ../core/flags.ts
 *   - ../state/update-queue.ts
 *
 * Single source of truth mirrored from:
 *   packages/react-reconciler/src/ReactFiberThrow.js (throwException, createClassErrorUpdate)
 *   packages/react-reconciler/src/ReactFiberUnwindWork.js (unwindWork, unwindInterruptedWork)
 */

import { DidCapture, type Flags, Incomplete, NoFlags, ShouldCapture } from "../core/flags.ts";
import { type Lane, NoLane } from "../core/lanes.ts";
import {
  CaptureUpdate,
  cloneUpdateQueue,
  createUpdateQueue,
  enqueueCapturedUpdate,
  processUpdateQueue,
  type UpdateQueueState,
} from "../state/update-queue.ts";

export interface ErrorBoundaryState {
  hasBoundary: boolean;
  committedHasError: boolean;
  wipHasError: boolean;
  flags: Flags;
  currentQueue: UpdateQueueState;
  wipQueue: UpdateQueueState;
  stackDepth: number;
  unwinding: boolean;
  rootFatalError: boolean;
}

export function createErrorBoundaryState(hasBoundary: boolean = true): ErrorBoundaryState {
  return {
    hasBoundary,
    committedHasError: false,
    wipHasError: false,
    flags: NoFlags,
    currentQueue: createUpdateQueue(0),
    wipQueue: createUpdateQueue(0),
    stackDepth: 0,
    unwinding: false,
    rootFatalError: false,
  };
}

/**
 * Mirrors throwException (ReactFiberThrow.js:239–430):
 * - Marks source Incomplete, marks nearest ErrorBoundary ShouldCapture,
 *   and enqueues a CaptureUpdate onto wipQueue ONLY (never currentQueue!).
 */
export function throwInRender(
  eb: ErrorBoundaryState,
  lane: Lane,
  pushedContextFrames: number,
): void {
  eb.stackDepth = pushedContextFrames;
  eb.wipQueue = cloneUpdateQueue(eb.currentQueue);
  if (!eb.hasBoundary) {
    eb.flags |= Incomplete;
    eb.rootFatalError = true;
    eb.unwinding = true;
    return;
  }
  eb.flags = (eb.flags & ~DidCapture) | ShouldCapture;
  enqueueCapturedUpdate(eb.wipQueue, {
    lane,
    tag: CaptureUpdate,
    op: "set",
    value: 1,
    hasCallback: false,
  });
  eb.unwinding = true;
}

/**
 * Mirrors unwindWork (ReactFiberUnwindWork.js:119–290):
 * Pops all context stack frames back to 0 and converts ShouldCapture -> DidCapture.
 */
export function unwindErrorBoundary(eb: ErrorBoundaryState): void {
  if (!eb.unwinding) {
    return;
  }
  eb.stackDepth = 0;
  eb.unwinding = false;
  if ((eb.flags & ShouldCapture) !== NoFlags) {
    eb.flags = (eb.flags & ~ShouldCapture) | DidCapture;
  }
}

/**
 * Mirrors re-rendering the ErrorBoundary after unwind (DidCapture set):
 * Processes the CaptureUpdate on wipQueue to compute fallback error state.
 */
export function renderAndCommitErrorFallback(eb: ErrorBoundaryState, lane: Lane): void {
  if ((eb.flags & DidCapture) === NoFlags || eb.unwinding) {
    return;
  }
  const res = processUpdateQueue(eb.wipQueue, lane);
  eb.wipHasError = res.memoizedState === 1;
  eb.committedHasError = eb.wipHasError;
  eb.currentQueue = cloneUpdateQueue(eb.wipQueue);
  eb.flags = eb.flags & ~DidCapture;
}

/**
 * Mirrors aborting a WIP render that threw (e.g. preempted before commit):
 * Discards wipQueue so CaptureUpdate NEVER leaks into committed currentQueue!
 */
export function abortThrownWipRender(eb: ErrorBoundaryState): void {
  eb.stackDepth = 0;
  eb.unwinding = false;
  eb.wipHasError = eb.committedHasError;
  eb.wipQueue = cloneUpdateQueue(eb.currentQueue);
  eb.flags = eb.flags & ~(ShouldCapture | DidCapture | Incomplete);
}

export function resetErrorBoundary(eb: ErrorBoundaryState): void {
  if (!eb.committedHasError || eb.unwinding) {
    return;
  }
  eb.committedHasError = false;
  eb.wipHasError = false;
  eb.currentQueue = createUpdateQueue(0);
  eb.wipQueue = createUpdateQueue(0);
  eb.flags = NoFlags;
  eb.rootFatalError = false;
}
