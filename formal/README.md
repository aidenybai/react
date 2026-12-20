# Direct Formal Verification of React Core Source Code with `tla-ts`

This directory formally verifies **React's actual source code** (`packages/react`, `packages/react-reconciler`, `packages/scheduler`, `packages/shared`) directly inside [`tla-ts`](https://github.com/aidenybai/tla-ts) (`tla@0.0.23-dev.3806640e5`) — **not** mocked or rewritten simplified clones.

All 9 model-checked specs import and execute React's real implementation (204 Flow-stripped ESM modules generated mechanically from `packages/`), complemented by 5 unbounded inductive TLAPM proof modules (`prove(await compile(...))` and `tla tlapm --strict`).

---

## How Real React Sources Are Directly Imported (Zero Rewritten React Logic)

React's workspace source files use Flow type annotations, bare Rollup/Jest aliases (`shared/*`, `scheduler`, `react`, `react-reconciler/src/*`), build-time globals (`__DEV__`, `__EXPERIMENTAL__`, `__PROFILE__`, `__VARIANT__`), and omit `"type": "module"` in `packages/*/package.json`.

`formal/prepare-react.mjs` performs a **100% mechanical preparation step** into gitignored `formal/.react-esm/`:
1. Strips Flow types using `flow-remove-types` (preserving React's exact runtime logic 1:1).
2. Prepends React's standard production build constants (`__DEV__ = false`, `__EXPERIMENTAL__ = false`, `__PROFILE__ = false`, `__VARIANT__ = false`).
3. Rewrites React's module aliases to relative `.js` ESM paths:
   - `scheduler` -> React's own deterministic `packages/scheduler/src/forks/SchedulerMock.js` (which directly runs React's real `SchedulerMinHeap.js`, `SchedulerPriorities.js`, `taskQueue`, and `timerQueue` without browser `MessageChannel`/`setTimeout` I/O).
   - `shared/ReactSharedInternals` -> `packages/react/src/ReactSharedInternalsClient.js` (resolving a Rollup-only ESM circular import without altering any runtime object).

### Transparent Host & `tla-ts` Boundaries

Only **two** thin host-environment shims exist (both strictly outside React's reconciler/scheduler algorithms):

1. **`formal/host/ReactFiberConfig.formal.js` (Official Renderer Host Boundary):**
   Implements ONLY the renderer host contract defined by `packages/react-reconciler/src/ReactFiberConfig.js` (analogous to `packages/react-noop-renderer`): an in-memory host DOM container (`createInstance`, `appendChild`, `insertBefore`, `removeChild`, `commitUpdate`, `hideInstance`/`unhideInstance`) plus hydration host cursor hooks (`canHydrateInstance`, `hydrateInstance`, `getFirstHydratableChildWithinContainer`, etc.). Re-exports React's own `ReactFiberConfigWithNo*` modules for unused renderer features.
2. **`formal/host/ReactComponentStackFrame.formal.js` (`tla-ts` V8 `Error.stack` Boundary):**
   `packages/shared/ReactComponentStackFrame.js:23–26` executes `try { throw Error(); } catch (x) { x.stack.trim()... }` solely to probe V8 stack-trace prefixes when formatting diagnostic `componentStack` strings for `onCaughtError`. `tla-ts` intentionally refuses to synthesize V8 frame positions (`"tla-ts can't tell the position V8 gives this frame"`). This 15-line diagnostic formatter returns deterministic `"\n    in " + name` strings so **100% of React's real `ReactFiberThrow.js`, `ReactFiberUnwindWork.js`, `enqueueCapturedUpdate`, and ErrorBoundary commit path** executes unmodified inside `tla-ts`.
3. **Unbounded TLAPM Prover Boundary (`prove(await compile(...))`):**
   `tla-ts`'s TypeScript-to-TLAPS translator (`prove(await compile(...))`) operates on single-file pure TS without `import` statements or bitwise `&`/`|` operators (and assigns equal precedence to `/\` and `\/`, so implications are written via `if (...) { return ...; } return true;`). Therefore, finite-state model checks (`compile` + `check`) execute React's full multi-file JS source directly, while unbounded inductive TLAPM proofs (`formal/proofs/*.proof.ts` and `EXTENDS`-composed `formal/proofs/ReactInvariantsProof.tla`) prove key algebraic and inductive invariants for **all** unbounded execution lengths.

---

## Shared Composable Harness (`formal/lib/`) — Maximum Reuse

Zero specs duplicate React imports, root setup, or invariant walkers:
- `formal/lib/lanes-imports.ts` — Canonical re-export hub for real `ReactFiberDevToolsHook.js`, `ReactFiberLane.js`, `ReactFiberFlags.js`, `ReactWorkTags.js`.
- `formal/lib/scheduler-imports.ts` — Canonical re-export hub for real `SchedulerPriorities.js`, `SchedulerMinHeap.js`, `SchedulerMock.js`, plus shared `checkRealMinHeapInvariant`.
- `formal/lib/reconciler-harness.ts` — Canonical re-export hub for real `ReactClient.js`, `ReactFiberReconciler.js`, `ReactFiberWorkLoop.js`, `ReactFiberClassUpdateQueue.js`, `ReactFiber.js`, `ReactRootTags.js`, `ReactTypeOfMode.js`, `SchedulerMock.js`, plus shared `createFormalRoot()` and `createFormalHydrationRoot()`.
- `formal/lib/fiber-invariants.ts` — Shared reusable invariant walkers operating directly on React's live `Fiber`, `FiberRoot`, and host `Container` objects:
  - `checkRealRootLaneInvariants(root)`
  - `checkRealFiberTreeInvariants(rootFiber, root)` (verifies real `fiber.child` / `fiber.sibling` / `fiber.return` pointers, double-buffer `alternate.alternate === fiber` symmetry, and `childLanes` soundness whenever `getConcurrentlyUpdatedLanesForRoot(root) === NoLanes`)
  - `checkRealHostTreeMatchesFiberTree(container, root)` (1:1 structural & instance-identity isomorphism between committed `root.current` Host fibers and `container.children`)

---

## Real React Source Coverage & Verification Results

Run `cd formal && npm run verify && npm run tlapm`:

| Module | Shared Harness Imports | Real React Source Files & Functions Verified | Distinct States | Depth | Invs / Theorems | TLAPM | Status |
|---|---|---|---:|---:|---:|---:|---|
| `L0: specs/l0-lanes-real.tla.ts` | `lib/lanes-imports` | `ReactFiberLane.js` (`getNextLanes`, `getNextLanesToFlushSync`, `getEntangledLanes`, `markRootUpdated/Suspended/Pinged/Finished/Entangled`, `markStarvedLanesAsExpired`, `createLaneMap`) | 17,430 | 28 | 5 | - | PASS |
| `L0: specs/l0-scheduler-real.tla.ts` | `lib/scheduler-imports` | `SchedulerMinHeap.js` (`push`, `pop`, `peek`, `siftUp`, `siftDown`, `compare`) + `SchedulerMock.js` (`unstable_scheduleCallback` immediate & delayed, `unstable_cancelCallback`, `unstable_advanceTime`, `unstable_flushExpired`, `unstable_flushAllWithoutAsserting`) | 17,344 | 15 | 4 | - | PASS |
| `L1: specs/l1-update-queue-real.tla.ts` | `lib/reconciler-harness` | `ReactFiberClassUpdateQueue.js` (`initializeUpdateQueue`, `cloneUpdateQueue`, `createUpdate`, `enqueueCapturedUpdate`, `processUpdateQueue`) + `ReactFiber.js` (`createFiberFromTypeAndProps`, `createWorkInProgress`) | 288 | 8 | 4 | - | PASS |
| `L1: specs/l1-hooks-real.tla.ts` | `lib/fiber-invariants`, `lib/reconciler-harness` | `ReactFiberHooks.js` (`useState` non-commutative Sync/Transition rebasing & eager bailout, `useDeferredValue`, `useSyncExternalStore` mid-render `StoreConsistency` tearing guard) + `ReactFiberWorkLoop.js` | 4,595 | 12 | 4 | - | PASS |
| `L2: specs/l2-reconciler-childfiber-real.tla.ts` | `lib/fiber-invariants`, `lib/reconciler-harness` | `ReactChildFiber.js` (`reconcileChildrenArray`, `placeChild`, `deleteRemainingChildren`, keyed DOM instance reuse) + `ReactFiberWorkLoop.js` (`unstable_flushNumberOfYields` mid-render yields & Sync preemption) + `ReactFiberCompleteWork.js` (`bubbleProperties`) | 359 | 8 | 4 | - | PASS |
| `L3: specs/l3-context-suspense-errors-real.tla.ts` | `lib/fiber-invariants`, `lib/reconciler-harness` | `ReactFiberNewContext.js` (`createContext`/`useContext` piercing `React.memo`), `ReactFiberSuspenseComponent.js` (thrown wakeable + ping/retry), `ReactFiberOffscreenComponent.js` (`React.Activity` hiding, state preservation & effect detachment), `ReactFiberThrow.js` + `ReactFiberUnwindWork.js` (`ErrorBoundary` `getDerivedStateFromError`) | 3,389 | 8 | 5 | - | PASS |
| `L4: specs/l4-commit-effects-real.tla.ts` | `lib/fiber-invariants`, `lib/reconciler-harness` | `ReactFiberCommitWork.js` + `ReactFiberCommitEffects.js` (`useInsertionEffect` -> `useLayoutEffect` + callback `ref` -> `useEffect`, destroy-before-create, ref detach-before-attach, unmount cleanup completeness) | 52 | 7 | 4 | - | PASS |
| `L5: specs/l5-hydration-real.tla.ts` | `lib/fiber-invariants`, `lib/reconciler-harness` | `ReactFiberHydrationContext.js` + `ReactFiberShellHydration.js` (`createHydrationContainer`, in-place server DOM claim & reuse, hydration mismatch `ForceClientRender` recovery) | 6 | 3 | 3 | - | PASS |
| `SYS: specs/react-system-real.tla.ts` | `lib/fiber-invariants`, `lib/reconciler-harness` | Full `ReactFiberReconciler` + `ReactClient` + `SchedulerMock` composing `useState` (Transition+Sync), `Context`+`memo`, `Suspense`+ping, `useSyncExternalStore` tearing check, `useLayoutEffect`+`useEffect`, and concurrent yields simultaneously | 5,267 | 11 | 4 | - | PASS |
| `P-L0: proofs/lane-priority.proof.ts` | *(single-file TS proof)* | Unbounded lane lattice & expiration invariance (`prove(await compile(...))`) | ∞ | ∞ | 6 | 55/55 | PASS |
| `P-L1: proofs/update-queue-rebase.proof.ts` | *(single-file TS proof)* | Unbounded UpdateQueue rebasing conservation (`prove(await compile(...))`) | ∞ | ∞ | 5 | 37/37 | PASS |
| `P-L2: proofs/child-lanes-bailout.proof.ts` | *(single-file TS proof)* | Unbounded `childLanes` & bailout soundness (`prove(await compile(...))`) | ∞ | ∞ | 5 | 43/43 | PASS |
| `P-L4: proofs/commit-effects-order.proof.ts` | *(single-file TS proof)* | Unbounded 4-phase commit, ref & cleanup soundness (`prove(await compile(...))`) | ∞ | ∞ | 8 | 55/55 | PASS |
| `P-TLA: proofs/ReactInvariantsProof.tla` | `EXTENDS ReactLaneAlgebra` | Composed unbounded TLA+ lane lattice & root invariance (`tla tlapm --strict`) | ∞ | ∞ | 11 theorems | 35/35 | PASS |

**Totals:**
- **9 direct real-React model-checked specs:** **48,730 distinct states**, **37 invariants**, **0 violations**
- **5 unbounded TLAPM proofs:** **225/225 obligations proved**, **0 failures**
- **4/4 real React source bugs reproduced & confirmed directly** by `verify-all.mjs`

---

## Real React Source Bugs & Subtleties Uncovered Directly by Model Checking

### 4 Confirmed Bugs in React's Actual Source Code (Reproduced in `verify-all.mjs`)

1. **`BUG-1` — Stale Entanglement Resurrection in `packages/react-reconciler/src/ReactFiberLane.js:1030–1040` (`markRootFinished` / `getEntangledLanes`) — Discovered automatically by `tla-ts` in a 6-step counterexample!**
   - **Trace:** `scheduleTransition1 (T1)` -> `beginRender (wip=T1)` -> `scheduleEntangledTransition2 (markRootEntangled(root, T1|T2))` -> `finishWip (commits T1, remaining=T2)` -> `beginRender (picks T2)` -> `suspendWip`.
   - **Cause:** `markRootFinished` clears `entanglements[index(T1)] = NoLanes`, but **never removes `T1` from surviving `entanglements[index(T2)]`**, which still holds `T1 | T2`. On the next render of `T2`, `getEntangledLanes(root, T2)` reads `entanglements[index(T2)]` and **resurrects already-committed `T1`** (`returns 768 = T1|T2` when `pendingLanes = 512 = T2`). When that render suspends, `markRootSuspended` pollutes `root.suspendedLanes` with `T1`, violating `suspendedLanes ⊆ pendingLanes`!

2. **`BUG-2` — Unreachable `OffscreenLane` Error-Retry Branch in `packages/react-reconciler/src/ReactFiberLane.js:600–607` (`getLanesToRetrySynchronouslyOnError`)**:
   - `const everythingButOffscreen = root.pendingLanes & ~OffscreenLane;` masks out `OffscreenLane`, so the subsequent `if (everythingButOffscreen & OffscreenLane)` is unconditionally `0` (intended `root.pendingLanes & OffscreenLane`). Directly calling `getLanesToRetrySynchronouslyOnError({ pendingLanes: OffscreenLane, errorRecoveryDisabledLanes: 0 }, OffscreenLane)` returns `0` instead of `OffscreenLane`.

3. **`BUG-3` — Bitwise No-Op Entanglement in `packages/react-reconciler/src/ReactFiberLane.js:425–431` (`getEntangledLanes`)**:
   - `entangledLanes |= entangledLanes & DefaultLane` is algebraically identical to `entangledLanes` (`x | (x & y) === x`), failing to entangle pending `DefaultLane` work into an `InputContinuousLane` render (intended `root.pendingLanes & DefaultLane`).

4. **`BUG-4` — Dead `queue.shared.lanes` Reset in `packages/react-reconciler/src/ReactFiberClassUpdateQueue.js:679` (`processUpdateQueue`)**:
   - Inside `if (firstBaseUpdate !== null)`, `if (firstBaseUpdate === null) { queue.shared.lanes = NoLanes; }` is unreachable because `firstBaseUpdate` is never reassigned (intended `newFirstBaseUpdate === null`), leaving stale transition lanes on `queue.shared.lanes` even after the queue completely drains.

### 2 Subtle Real-React Architectural Invariants Surfaced by `tla-ts`

- **Deferred `childLanes` bubbling (`ReactFiberConcurrentUpdates.js:119–134`):** When `l1-hooks-real.tla.ts` checked `childLanes` immediately after `dispatchSetState`, `tla-ts` revealed that real React sets `fiber.lanes` immediately (for eager bailout detection) while deferring ancestor `childLanes` updates into `concurrentQueues` until `finishQueueingConcurrentUpdates(root)` runs at the start of the next render. `checkRealFiberTreeInvariants` captures this exact contract using React's real `getConcurrentlyUpdatedLanesForRoot(root)`.
- **Bailout `return` pointer alias inside `<Suspense>` (`ReactFiberCompleteWork.js:876`):** When `l3-context-suspense-errors-real.tla.ts` committed a `<Suspense>` fallback, `tla-ts` surfaced that the hidden `OffscreenComponent` (`tag=22`) bails out without cloning its primary child, so the child's `.return` pointer validly points to `parent.alternate` rather than `parent` (`child.return === parent || child.return === parent.alternate`).

---

## How to Run

```bash
cd formal
npm install
npm run verify   # Runs prepare-react, 4 bug witnesses, all 9 real-React model checks, and 5 TLAPM proofs
npm run tlapm    # Runs `tla tlapm --strict proofs/ReactInvariantsProof.tla` directly
```
