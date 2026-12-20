/**
 * Layer 2 — Shared React Fiber Work Loop (`ReactFiberWorkLoop.js` / `ReactFiberRootScheduler.js`)
 *
 * Imports Layers 0 & 1:
 *   - ../core/lanes.ts
 *   - ../core/flags.ts
 *   - ../core/work-tags.ts
 *   - ../core/fiber.ts
 *   - ../state/update-queue.ts
 *
 * Composes double-buffered trees, lane scheduling, update queues, bailout,
 * time-sliced unit-of-work stepping, higher-priority interruption & restart,
 * bottom-up `bubbleProperties`, and atomic `current <-> wip` commit swap.
 */

import {
  bubbleProperties,
  createDoubleBufferedTree,
  createFiber,
  type DoubleBufferedTree,
  markUpdateLaneFromFiberToRoot,
  prepareWorkInProgressTree,
  swapCurrentAndWip,
} from "../core/fiber.ts";
import { NoFlags, PerformedWork, Update } from "../core/flags.ts";
import {
  createRootLaneState,
  getEntangledLanes,
  getNextLanes,
  includesSomeLane,
  type Lane,
  type Lanes,
  markRootFinished,
  markRootUpdated,
  mergeLanes,
  NoLanes,
  type RootLaneState,
} from "../core/lanes.ts";
import { FunctionComponent, HostComponent, HostRoot } from "../core/work-tags.ts";
import {
  cloneUpdateQueue,
  createUpdateQueue,
  enqueueClassUpdate,
  processUpdateQueue,
  type UpdateOp,
  type UpdateQueueState,
  UpdateState,
} from "../state/update-queue.ts";

export type RenderPhase = "idle" | "rendering" | "readyToCommit";

export interface WorkLoopState {
  tree: DoubleBufferedTree;
  root: RootLaneState;
  currentQueues: UpdateQueueState[];
  wipQueues: UpdateQueueState[];
  renderPhase: RenderPhase;
  wipLanes: Lanes;
  wipCursor: number; // 0..N-1 DFS index during concurrent rendering
  interruptedCount: number;
  bailoutCount: number;
}

/**
 * Creates a canonical 3-node fiber tree:
 *   0: HostRoot -> child 1: FunctionComponent (Parent) -> child 2: HostComponent (Leaf)
 */
export function createStandardWorkLoop(): WorkLoopState {
  const nodes = [
    createFiber(0, HostRoot, -1, [1], 0),
    createFiber(1, FunctionComponent, 0, [2], 0),
    createFiber(2, HostComponent, 1, [], 0),
  ];
  const currentQueues = [createUpdateQueue(0), createUpdateQueue(0), createUpdateQueue(0)];
  const wipQueues = currentQueues.map((q) => cloneUpdateQueue(q));
  return {
    tree: createDoubleBufferedTree(nodes),
    root: createRootLaneState(),
    currentQueues,
    wipQueues,
    renderPhase: "idle",
    wipLanes: NoLanes,
    wipCursor: 0,
    interruptedCount: 0,
    bailoutCount: 0,
  };
}

/**
 * Mirrors scheduleUpdateOnFiber + enqueueConcurrentClassUpdate + markUpdateLaneFromFiberToRoot.
 * Enqueues onto BOTH currentQueues and (if active) wipQueues so neither commit nor restart loses updates.
 */
export function scheduleUpdateOnFiber(
  wl: WorkLoopState,
  fiberId: number,
  lane: Lane,
  op: UpdateOp,
  value: number,
): void {
  const update = { lane, tag: UpdateState as 0, op, value, hasCallback: false };
  enqueueClassUpdate(wl.currentQueues[fiberId], update);
  if (wl.tree.wipActive) {
    enqueueClassUpdate(wl.wipQueues[fiberId], update);
  }
  markUpdateLaneFromFiberToRoot(wl.tree, fiberId, lane);
  markRootUpdated(wl.root, lane);
}

/**
 * Mirrors prepareFreshStack (ReactFiberWorkLoop.js): clones current tree and queues into wip.
 */
export function prepareFreshStack(wl: WorkLoopState, lanes: Lanes): void {
  prepareWorkInProgressTree(wl.tree);
  for (let i = 0; i < wl.currentQueues.length; i++) {
    wl.wipQueues[i] = cloneUpdateQueue(wl.currentQueues[i]);
  }
  wl.wipLanes = lanes;
  wl.wipCursor = 0;
  wl.renderPhase = "rendering";
}

/**
 * Mirrors ensureRootIsScheduled + renderRootConcurrent start/interruption check:
 * Picks highest-priority nextLanes; if higher priority than current wipLanes, interrupts and restarts.
 */
export function ensureWorkStartedOrInterrupted(wl: WorkLoopState): boolean {
  const next = getNextLanes(wl.root, wl.renderPhase === "rendering" ? wl.wipLanes : NoLanes, false);
  if (next === NoLanes) {
    return false;
  }
  const entangled = getEntangledLanes(wl.root, next);
  if (wl.renderPhase === "idle") {
    prepareFreshStack(wl, entangled);
    return true;
  }
  if (wl.renderPhase === "rendering" && entangled !== wl.wipLanes) {
    // Higher-priority lane preempted in-progress concurrent render
    wl.interruptedCount += 1;
    prepareFreshStack(wl, entangled);
    return true;
  }
  return false;
}

/**
 * Mirrors performUnitOfWork (beginWork + bailout + completeWork/bubbleProperties).
 * Processes one fiber per step to model concurrent time-slicing yields between units of work.
 */
export function performUnitOfWorkStep(wl: WorkLoopState): void {
  if (wl.renderPhase !== "rendering") {
    return;
  }

  const id = wl.wipCursor;
  const wipFiber = wl.tree.wip[id];
  const hasOwnWork = includesSomeLane(wipFiber.lanes, wl.wipLanes);
  const hasChildWork = includesSomeLane(wipFiber.childLanes, wl.wipLanes);

  if (!hasOwnWork && !hasChildWork) {
    // Mirrors attemptEarlyBailoutIfNoScheduledUpdate: entire subtree can bail out safely
    wl.bailoutCount += 1;
    finishRenderPass(wl);
    return;
  }

  if (hasOwnWork) {
    const res = processUpdateQueue(wl.wipQueues[id], wl.wipLanes);
    wipFiber.memoizedValue = res.memoizedState;
    wipFiber.pendingValue = res.memoizedState;
    wipFiber.lanes = res.remainingLanes;
    wipFiber.flags = wipFiber.flags | PerformedWork | Update;
  }

  if (hasChildWork && id + 1 < wl.tree.wip.length) {
    wl.wipCursor = id + 1;
  } else {
    finishRenderPass(wl);
  }
}

/**
 * Runs completeWork / bubbleProperties bottom-up from deepest node to HostRoot.
 */
export function finishRenderPass(wl: WorkLoopState): void {
  for (let i = wl.tree.wip.length - 1; i >= 0; i--) {
    bubbleProperties(wl.tree.wip, i);
  }
  wl.renderPhase = "readyToCommit";
}

/**
 * Mirrors commitRootImpl: atomically swaps current <-> wip, installs committed queues,
 * clears finished lanes while preserving any remaining/skipped lanes on root.
 */
export function commitWorkLoop(wl: WorkLoopState): void {
  if (wl.renderPhase !== "readyToCommit") {
    return;
  }
  swapCurrentAndWip(wl.tree);
  for (let i = 0; i < wl.currentQueues.length; i++) {
    wl.currentQueues[i] = cloneUpdateQueue(wl.wipQueues[i]);
  }
  // Remaining lanes = root's own lanes | root's childLanes (from bubbleProperties)
  const rootFiber = wl.tree.current[0];
  const remaining = mergeLanes(rootFiber.lanes, rootFiber.childLanes);
  markRootFinished(wl.root, remaining);
  // Clear host effect flags on committed tree (commit finished)
  for (let i = 0; i < wl.tree.current.length; i++) {
    wl.tree.current[i].flags = NoFlags;
    wl.tree.current[i].subtreeFlags = NoFlags;
  }
  wl.wipLanes = NoLanes;
  wl.wipCursor = 0;
  wl.renderPhase = "idle";
}
