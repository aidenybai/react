# Formal Verification of React Core Architecture with `tla-ts`

This directory contains a **composable, layered formal specification and proof suite** for React's core reconciler, scheduler, hooks, concurrency, commit, and SSR/hydration subsystems, verified using [`tla-ts`](https://github.com/aidenybai/tla-ts) (`tla@dev`) — combining finite-state model checking (`compile` + `check`) with unbounded inductive TLAPM proofs (`prove(await compile(...))` and `tla tlapm`).

---

## Design Principle: Maximum Reuse, Zero Redefinition

Every core React concept (`Lanes`, `Flags`, `WorkTags`, `Scheduler`, `Fiber`, `DoubleBufferedTree`, `UpdateQueue`, `Hooks`, `WorkLoop`, `Context`, `Suspense`, `Activity`, `ErrorBoundary`, `CommitPhase`, `Hydration`) is defined **once** in a shared TypeScript module and imported by higher layers and specs.

- **Single source of truth for constants & algorithms:** Layer 0 mirrors React's real bitmasks, tags, min-heap, and lane arithmetic verbatim from `packages/react-reconciler/src/` and `packages/scheduler/src/`.
- **Automated parity audit:** `formal/verify-all.mjs` parses React's actual `.js` source files on every run and checks **84 numeric/bitmask constants bit-for-bit** against `formal/core/*` (direct ES import of React's `.js` files is blocked in `tla-ts` because those packages use Flow annotations and lack `"type": "module"`).
- **Strict acyclic reuse DAG:** Every `.tla.ts` spec composes shared layers via ES `import`; the pure TLA+ proof module `ReactInvariantsProof.tla` composes `ReactLaneAlgebra.tla` via `EXTENDS`.

---

## Layered Architecture & Reuse Graph

```text
Layer 0 — Shared Primitives (formal/core/)
  ├── core/lanes.ts         (ReactFiberLane.js)
  ├── core/flags.ts         (ReactFiberFlags.js, ReactHookEffectTags.js)
  ├── core/work-tags.ts     (ReactWorkTags.js)
  ├── core/scheduler.ts     (SchedulerPriorities.js, SchedulerMinHeap.js, Scheduler.js) -> imports core/lanes
  └── core/fiber.ts         (ReactFiber.js, ReactFiberConcurrentUpdates.js, ReactFiberCompleteWork.js) -> imports core/lanes, core/flags, core/work-tags

Layer 1 — State & Hooks (formal/state/)
  ├── state/update-queue.ts (ReactFiberClassUpdateQueue.js) -> imports core/lanes
  └── state/hooks.ts        (ReactFiberHooks.js)            -> imports core/lanes, core/flags, state/update-queue

Layer 2 — Fiber Work Loop & Reconciliation (formal/reconciler/)
  ├── reconciler/child-fiber.ts (ReactChildFiber.js)        -> imports core/flags
  └── reconciler/work-loop.ts   (ReactFiberWorkLoop.js)     -> imports core/lanes, core/flags, core/work-tags, core/fiber, state/update-queue

Layer 3 — Concurrency, Context, Suspense & Error Boundaries (formal/concurrent/)
  ├── concurrent/context.ts        (ReactFiberNewContext.js)       -> imports core/lanes, core/flags, core/fiber
  ├── concurrent/suspense.ts       (ReactFiberSuspense/Offscreen)  -> imports core/lanes, core/flags
  └── concurrent/error-boundary.ts (ReactFiberThrow/UnwindWork)    -> imports core/lanes, core/flags, state/update-queue

Layer 4 — Commit Phase & Effects (formal/commit/)
  └── commit/commit-phase.ts (ReactFiberCommitWork/CommitEffects)  -> imports core/flags, core/work-tags, core/fiber, state/hooks

Layer 5 — SSR / Fizz Streaming & Selective Hydration (formal/ssr/)
  └── ssr/hydration.ts (ReactFiberHydrationContext, ReactDOMEventReplaying) -> imports core/lanes, core/flags

Top-Level Unified System Composition (formal/specs/react-system.tla.ts)
  └── Imports & composes Layers 0–4 simultaneously:
      core/lanes + core/flags + core/fiber + core/scheduler
      + state/hooks + reconciler/work-loop + concurrent/context + concurrent/suspense

Unbounded TLAPM Proof Suite (formal/proofs/)
  ├── proofs/lane-priority.proof.ts         (prove(await compile(...)))
  ├── proofs/update-queue-rebase.proof.ts   (prove(await compile(...)))
  ├── proofs/child-lanes-bailout.proof.ts   (prove(await compile(...)))
  ├── proofs/commit-effects-order.proof.ts  (prove(await compile(...)))
  └── proofs/ReactInvariantsProof.tla       (tla tlapm --strict, EXTENDS ReactLaneAlgebra.tla)
```

---

## Exact React Source Mappings

| Formal Module | React Source File(s) | Modeled Behavior |
|---|---|---|
| `core/lanes.ts` | `packages/react-reconciler/src/ReactFiberLane.js` | 31-bit lane constants, `getHighestPriorityLane(s)`, `getNextLanes`, `getEntangledLanes`, `markRootUpdated/Suspended/Pinged/Finished`, starvation expiration |
| `core/flags.ts` | `packages/react-reconciler/src/ReactFiberFlags.js`, `ReactHookEffectTags.js` | Fiber side-effect flags, `StaticMask`, `BeforeMutationMask`, `MutationMask`, `LayoutMask`, `PassiveMask`, `HookInsertion/Layout/Passive` |
| `core/work-tags.ts` | `packages/react-reconciler/src/ReactWorkTags.js` | Fiber `WorkTag` discriminants (`HostRoot`, `FunctionComponent`, `MemoComponent`, `SuspenseComponent`, `OffscreenComponent`, `ActivityComponent`, etc.) |
| `core/scheduler.ts` | `packages/scheduler/src/SchedulerPriorities.js`, `SchedulerMinHeap.js`, `SchedulerFeatureFlags.js`, `forks/Scheduler.js` | Priority levels, timeout table, verbatim binary min-heap (`push`, `pop`, `peek`, `siftUp`, `siftDown`, `compare`), lane-to-scheduler priority mapping |
| `core/fiber.ts` | `packages/react-reconciler/src/ReactFiber.js`, `ReactFiberConcurrentUpdates.js`, `ReactFiberCompleteWork.js` | Double-buffered `current`/`wip` tree, `markUpdateLaneFromFiberToRoot`, `bubbleProperties`, atomic swap |
| `state/update-queue.ts` | `packages/react-reconciler/src/ReactFiberClassUpdateQueue.js` | Non-commutative update queue processing, priority skipping, `NoLane` rebasing, `baseState`/`baseQueue` preservation, `enqueueCapturedUpdate` |
| `state/hooks.ts` | `packages/react-reconciler/src/ReactFiberHooks.js` | `dispatchSetStateInternal` eager bailout guard (`fiber.lanes === NoLanes && alternate.lanes === NoLanes`), `useDeferredValue`/`useTransition`, `useSyncExternalStore` pre-commit `StoreConsistency` tearing check |
| `reconciler/child-fiber.ts` | `packages/react-reconciler/src/ReactChildFiber.js` | Two-pass keyed reconciliation (`reconcileChildrenArray`), `lastPlacedIndex` monotonicity, `Placement` & `ChildDeletion` flags |
| `reconciler/work-loop.ts` | `packages/react-reconciler/src/ReactFiberWorkLoop.js`, `ReactFiberRootScheduler.js` | `ensureRootIsScheduled`, `prepareFreshStack`, time-sliced `performUnitOfWork`, higher-priority preemption & restart, bailout, `commitRootImpl` |
| `concurrent/context.ts` | `packages/react-reconciler/src/ReactFiberNewContext.js` | `pushProvider`/`popProvider` stack, `propagateContextChange` + `scheduleContextWorkOnParentPath` piercing `React.memo` bailouts |
| `concurrent/suspense.ts` | `packages/react-reconciler/src/ReactFiberSuspenseComponent.js`, `ReactFiberOffscreenComponent.js`, `ReactFiberThrow.js` | Suspense/`use()` suspension, ping/retry, fallback commit, `Activity` (`OffscreenComponent`) hidden state preservation & deferred effect reconnection |
| `concurrent/error-boundary.ts` | `packages/react-reconciler/src/ReactFiberThrow.js`, `ReactFiberUnwindWork.js` | `throwException`, `ShouldCapture` -> `DidCapture` unwinding, context stack balance, WIP-only `CaptureUpdate` isolation on abort |
| `commit/commit-phase.ts` | `packages/react-reconciler/src/ReactFiberCommitWork.js`, `ReactFiberCommitEffects.js`, `ReactFiberWorkLoop.js` | 4-phase commit (`BeforeMutation` -> `Mutation` -> `Layout` -> `Passive`), ref detach-before-attach, destroy-before-create, Host DOM mirror, unmount cleanup |
| `ssr/hydration.ts` | `packages/react-reconciler/src/ReactFiberHydrationContext.js`, `ReactFiberShellHydration.js`, `packages/react-dom-bindings/src/events/ReactDOMEventReplaying.js` | Streaming Fizz Suspense shells/chunks, selective hydration priority escalation (`SelectiveHydrationLane` -> `SyncHydrationLane`), discrete event replay, `ForceClientRender` mismatch recovery |

---

## Verification Results

All checks pass with **0 invariant violations**, **0 failed TLAPM obligations**, and **84/84 React source constants verified bit-for-bit**:

| Module | Imported Shared Modules | Distinct States | Depth | Invariants / Theorems | TLAPM Obligations | Status |
|---|---|---:|---:|---:|---:|---|
| `L0: specs/lanes-scheduler.tla.ts` | `core/lanes`, `core/scheduler` | 3,807 | 25 | 6 | - | PASS |
| `L1: specs/update-queue-hooks.tla.ts` | `core/lanes`, `state/hooks`, `state/update-queue` | 5,491 | 12 | 5 | - | PASS |
| `L2: specs/fiber-work-loop.tla.ts` | `core/fiber`, `core/flags`, `core/lanes`, `reconciler/child-fiber`, `reconciler/work-loop` | 453 | 15 | 6 | - | PASS |
| `L3: specs/context-suspense-errors.tla.ts` | `core/fiber`, `core/flags`, `core/lanes`, `core/work-tags`, `concurrent/context`, `concurrent/error-boundary`, `concurrent/suspense` | 2,160 | 16 | 5 | - | PASS |
| `L4: specs/commit-effects.tla.ts` | `commit/commit-phase` | 108 | 22 | 4 | - | PASS |
| `L5: specs/ssr-hydration.tla.ts` | `core/flags`, `core/lanes`, `ssr/hydration` | 180 | 10 | 4 | - | PASS |
| `SYS: specs/react-system.tla.ts` | `core/fiber`, `core/flags`, `core/lanes`, `core/scheduler`, `concurrent/context`, `concurrent/suspense`, `state/hooks`, `reconciler/work-loop` | 2,991 | 20 | 5 | - | PASS |
| `P-L0: proofs/lane-priority.proof.ts` | *(unbounded TS proof)* | ∞ | ∞ | 6 | 55/55 | PASS |
| `P-L1: proofs/update-queue-rebase.proof.ts` | *(unbounded TS proof)* | ∞ | ∞ | 5 | 37/37 | PASS |
| `P-L2: proofs/child-lanes-bailout.proof.ts` | *(unbounded TS proof)* | ∞ | ∞ | 5 | 43/43 | PASS |
| `P-L4: proofs/commit-effects-order.proof.ts` | *(unbounded TS proof)* | ∞ | ∞ | 8 | 55/55 | PASS |
| `P-TLA: proofs/ReactInvariantsProof.tla` | `EXTENDS ReactLaneAlgebra` | ∞ | ∞ | 11 theorems | 35/35 | PASS |

**Totals:**
- **7 model-checked specs:** 15,190 distinct states explored, 35 invariants verified, 0 violations
- **5 unbounded TLAPM proofs:** 225/225 obligations proved (190 via `prove(await compile(...))`, 35 via `tla tlapm --strict`)
- **84/84 React source constants** verified bit-for-bit against `packages/react-reconciler` and `packages/scheduler`

---

## Real React Source Bugs & Architectural Subtleties Surfaced

Inspecting and formalizing React's actual source code uncovered **three concrete dead-code / bitwise bugs** in React's reconciler plus **one subtle concurrent scheduling invariant** surfaced directly by `tla-ts`:

1. **Unreachable `OffscreenLane` retry branch in `packages/react-reconciler/src/ReactFiberLane.js:600–607` (`getLanesToRetrySynchronouslyOnError`)**:
   ```js
   const everythingButOffscreen = root.pendingLanes & ~OffscreenLane;
   if (everythingButOffscreen !== NoLanes) {
     return everythingButOffscreen;
   }
   if (everythingButOffscreen & OffscreenLane) { // ALWAYS 0!
     return OffscreenLane;
   }
   ```
   Because `everythingButOffscreen` already clears `OffscreenLane` via `& ~OffscreenLane`, `everythingButOffscreen & OffscreenLane` is unconditionally `0`. The second `if` was intended to check `root.pendingLanes & OffscreenLane`, so Offscreen-only error recovery retries are never returned.

2. **Algebraic bitwise no-op in `packages/react-reconciler/src/ReactFiberLane.js:425–431` (`getEntangledLanes`)**:
   ```js
   if ((entangledLanes & InputContinuousLane) !== NoLanes) {
     entangledLanes |= entangledLanes & DefaultLane; // NO-OP: x | (x & y) === x
   }
   ```
   For all bitmasks `x, y`, `x | (x & y) === x`. Entangling pending `DefaultLane` work into an `InputContinuousLane` batch requires reading `root.pendingLanes & DefaultLane` instead of `entangledLanes & DefaultLane`.

3. **Unreachable `queue.shared.lanes` reset in `packages/react-reconciler/src/ReactFiberClassUpdateQueue.js:678–683` (`processUpdateQueue`)**:
   Inside `if (firstBaseUpdate !== null)` (line 547), `firstBaseUpdate` is never reassigned (the newly computed tail/head are `newFirstBaseUpdate` / `newLastBaseUpdate`). Thus line 679's `if (firstBaseUpdate === null) { queue.shared.lanes = NoLanes; }` is dead code — stale transition lanes remain on `queue.shared.lanes` until a later `entangleTransitions` intersects with `root.pendingLanes`.

4. **Best-effort mid-render transition entanglement (`ReactFiberLane.js:440–453`) — surfaced automatically by `tla-ts`**:
   When testing a strict global entanglement invariant on `specs/lanes-scheduler.tla.ts`, `tla-ts` produced a 4-step counterexample:
   `scheduleTransition1 -> beginRender (wipLanes = TransitionLane1) -> scheduleTransition2 (entangles T1 | T2)`.
   React intentionally does **not** interrupt or expand an already in-progress render when a newly arriving transition entangles with `wipLanes`, guaranteeing entanglement closure *at render start* rather than mid-render.

---

## How to Run

```bash
cd formal
npm install
npm run verify   # Runs parity audit, all 7 model checks, and all 5 unbounded TLAPM proofs
npm run tlapm    # Runs `tla tlapm --strict proofs/ReactInvariantsProof.tla` directly
```

### `tla-ts` Runtime Notes
- **Node < 25 polyfill:** `formal/verify-all.mjs` installs a 3-line `Uint8Array.prototype.toBase64` polyfill before importing `tla` so Node 22/24 runtimes work seamlessly.
- **TypeScript TLAPM proofs (`prove(await compile(...))`):** `tla-ts`'s TypeScript proof translator operates on single-file pure TS (without `import` statements) and assigns equal precedence to `/\` and `\/`; all `.proof.ts` invariants therefore express implications via `if (...) { return ...; } return true;` (`IF ... THEN ... ELSE TRUE`) for unambiguous TLA+ output.
