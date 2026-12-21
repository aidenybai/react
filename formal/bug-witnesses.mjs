/**
 * Executable Real-React Source Bug Witnesses
 *
 * Directly invokes React's unmodified source code (from `.react-esm/`) to
 * reproduce the 4 real bugs uncovered during formalization.
 */

function createMinimalLaneRoot(Lanes) {
  return {
    pendingLanes: Lanes.NoLanes,
    suspendedLanes: Lanes.NoLanes,
    pingedLanes: Lanes.NoLanes,
    warmLanes: Lanes.NoLanes,
    expiredLanes: Lanes.NoLanes,
    entangledLanes: Lanes.NoLanes,
    indicatorLanes: Lanes.NoLanes,
    errorRecoveryDisabledLanes: Lanes.NoLanes,
    shellSuspendCounter: 0,
    entanglements: Lanes.createLaneMap(Lanes.NoLanes),
    expirationTimes: Lanes.createLaneMap(Lanes.NoTimestamp),
    hiddenUpdates: Lanes.createLaneMap(null),
    pooledCacheLanes: Lanes.NoLanes,
    pooledCache: null,
  };
}

export async function runRealReactBugWitnesses() {
  // Evaluate DevToolsHook first to satisfy Rollup-only ESM cycle order
  await import("./.react-esm/packages/react-reconciler/src/ReactFiberDevToolsHook.js");
  const Lanes = await import("./.react-esm/packages/react-reconciler/src/ReactFiberLane.js");
  const ClassUQ = await import("./.react-esm/packages/react-reconciler/src/ReactFiberClassUpdateQueue.js");
  const Fiber = await import("./.react-esm/packages/react-reconciler/src/ReactFiber.js");
  const WorkTags = await import("./.react-esm/packages/react-reconciler/src/ReactWorkTags.js");
  const Mode = await import("./.react-esm/packages/react-reconciler/src/ReactTypeOfMode.js");

  // BUG-1: ReactFiberLane.js:1030-1040 (markRootFinished stale entanglement resurrection)
  const T1 = Lanes.SomeTransitionLane;
  const T2 = Lanes.SomeTransitionLane << 1;
  const root1 = createMinimalLaneRoot(Lanes);
  Lanes.markRootUpdated(root1, T1);
  const wip = Lanes.getEntangledLanes(root1, Lanes.getNextLanes(root1, Lanes.NoLanes, false));
  Lanes.markRootUpdated(root1, T2);
  Lanes.markRootEntangled(root1, T1 | T2);
  Lanes.markRootFinished(
    root1,
    wip,
    wip,
    root1.pendingLanes & ~wip,
    Lanes.NoLane,
    Lanes.NoLanes,
    Lanes.NoLanes,
  );
  const resurrected = Lanes.getEntangledLanes(
    root1,
    Lanes.getNextLanes(root1, Lanes.NoLanes, false),
  );
  Lanes.markRootSuspended(root1, resurrected, Lanes.NoLanes, Lanes.NoLane, true);

  // BUG-2: ReactFiberLane.js:604 (getLanesToRetrySynchronouslyOnError dead OffscreenLane check)
  const retryResult = Lanes.getLanesToRetrySynchronouslyOnError(
    { pendingLanes: Lanes.OffscreenLane, errorRecoveryDisabledLanes: Lanes.NoLanes },
    Lanes.OffscreenLane,
  );

  // BUG-3: ReactFiberLane.js:430 (getEntangledLanes bitwise no-op for DefaultLane)
  const entangledContinuous = Lanes.getEntangledLanes(
    {
      pendingLanes: Lanes.InputContinuousLane | Lanes.DefaultLane,
      entangledLanes: Lanes.NoLanes,
      entanglements: Lanes.createLaneMap(Lanes.NoLanes),
    },
    Lanes.InputContinuousLane,
  );

  // BUG-4: ReactFiberClassUpdateQueue.js:679 (dead `if (firstBaseUpdate === null)` reset)
  class SampleClass {}
  const fiber = Fiber.createFiberFromTypeAndProps(
    SampleClass,
    null,
    null,
    null,
    Mode.NoMode,
    Lanes.NoLanes,
  );
  fiber.tag = WorkTags.ClassComponent;
  fiber.memoizedState = { v: 0 };
  ClassUQ.initializeUpdateQueue(fiber);
  const update = ClassUQ.createUpdate(Lanes.SomeTransitionLane);
  update.payload = { v: 1 };
  update.next = update;
  fiber.updateQueue.shared.pending = update;
  fiber.updateQueue.shared.lanes = Lanes.SomeTransitionLane;
  ClassUQ.processUpdateQueue(fiber, null, null, Lanes.SomeTransitionLane);

  return [
    {
      id: "BUG-1",
      location: "ReactFiberLane.js:1030-1040 (markRootFinished / getEntangledLanes)",
      detail: `pendingLanes=${root1.pendingLanes} (T2), resurrected=${resurrected} (T1|T2) -> suspendedLanes=${root1.suspendedLanes} ⊈ pendingLanes`,
      reproduced: !Lanes.isSubsetOfLanes(root1.pendingLanes, root1.suspendedLanes),
    },
    {
      id: "BUG-2",
      location: "ReactFiberLane.js:604 (getLanesToRetrySynchronouslyOnError)",
      detail: `pendingLanes=OffscreenLane (${Lanes.OffscreenLane}) -> returns ${retryResult} instead of OffscreenLane`,
      reproduced: retryResult === Lanes.NoLanes,
    },
    {
      id: "BUG-3",
      location: "ReactFiberLane.js:430 (getEntangledLanes)",
      detail: `pending=InputContinuous|Default -> returns ${entangledContinuous} (DefaultLane omitted due to x |= x & DefaultLane no-op)`,
      reproduced: (entangledContinuous & Lanes.DefaultLane) === Lanes.NoLanes,
    },
    {
      id: "BUG-4",
      location: "ReactFiberClassUpdateQueue.js:679 (processUpdateQueue)",
      detail: `queue drained (firstBaseUpdate=${fiber.updateQueue.firstBaseUpdate}), yet queue.shared.lanes remains ${fiber.updateQueue.shared.lanes}`,
      reproduced:
        fiber.updateQueue.firstBaseUpdate === null &&
        fiber.updateQueue.shared.lanes !== Lanes.NoLanes,
    },
  ];
}
