# Direct Formal Verification of React with `tla-ts`

Formally verifies **React's actual source code** (`packages/react`, `packages/react-reconciler`, `packages/scheduler`, `packages/shared`) directly inside [`tla-ts`](https://github.com/aidenybai/tla-ts) (`tla@0.0.23-dev.3806640e5`) — combining finite-state model checking across 204 real React modules with unbounded inductive TLAPM proofs.

## Architecture

- **`prepare-react.mjs`**: Mechanically strips Flow annotations (`flow-remove-types`), injects React's production build constants (`__DEV__ = false`, etc.), and rewrites Rollup/Jest aliases (`shared/*`, `scheduler`, `react`, `react-reconciler/*`) into gitignored `.react-esm/`. Zero React logic is rewritten.
- **`host/` (Host-Only Boundaries)**:
  - `ReactFiberConfig.formal.js`: Implements only React's official renderer host boundary (`ReactFiberConfig.js`) with an in-memory DOM container and hydration cursor, re-exporting React's `ReactFiberConfigWithNo*` modules.
  - `ReactComponentStackFrame.formal.js`: Diagnostic-only formatter for `shared/ReactComponentStackFrame.js`, which otherwise throws `Error()` and reads V8's `error.stack` (unsupported in `tla-ts`). Keeps 100% of `ReactFiberThrow.js`, `ReactFiberUnwindWork.js`, and ErrorBoundary execution unmodified.
- **`lib/` (Shared Harness & Invariants)**:
  - `types.ts`: Shared TypeScript interfaces for React's live `Fiber`, `FiberRoot`, host DOM, and scheduler structures.
  - `lanes-imports.ts`, `scheduler-imports.ts`, `reconciler-harness.ts`: Direct re-export hubs plus shared drivers (`createLaneRootState`, `mountFormalApp`, `createHydrationFixture`, `createExternalStore`, `createSuspendableResource`, `evaluateArithmeticOps`).
  - `fiber-invariants.ts`: Shared invariant walkers (`checkRealRootLaneInvariants`, `checkRealFiberTreeInvariants`, `checkRealHostTreeMatchesFiberTree`, `checkRealReconcilerSoundness`).
- **`specs/`**: 9 direct real-React `.tla.ts` specs covering Layers 0–5 plus full cross-subsystem composition.
- **`proofs/`**: 4 single-file TypeScript unbounded inductive proofs (`prove(await compile(...))`) plus `ReactInvariantsProof.tla` (`EXTENDS ReactLaneAlgebra`, verified via `tla tlapm --strict`). *(Note: `tla-ts`'s TS-to-TLAPS translator requires single-file pure TS without imports or bitwise operators, so unbounded proofs complement the direct multi-file model checks.)*
- **`bug-witnesses.mjs` & `verify-all.mjs`**: Reproduces 4 real React source bugs directly against React's unmodified code and runs all model checks + TLAPM proofs.

## Verification Results

Run `cd formal && npm run verify && npm run tlapm`:

| Module | Real React Sources Verified | Distinct | Depth | Invs / Theorems | TLAPM | Status |
|---|---|---:|---:|---:|---:|---|
| `L0: specs/l0-lanes-real.tla.ts` | `ReactFiberLane.js` | 17,430 | 28 | 5 | - | PASS |
| `L0: specs/l0-scheduler-real.tla.ts` | `SchedulerMinHeap.js`, `SchedulerMock.js` | 17,344 | 15 | 4 | - | PASS |
| `L1: specs/l1-update-queue-real.tla.ts` | `ReactFiberClassUpdateQueue.js`, `ReactFiber.js` | 288 | 8 | 4 | - | PASS |
| `L1: specs/l1-hooks-real.tla.ts` | `ReactFiberHooks.js`, `ReactFiberWorkLoop.js` | 4,595 | 12 | 4 | - | PASS |
| `L2: specs/l2-reconciler-childfiber-real.tla.ts` | `ReactChildFiber.js`, `ReactFiberWorkLoop.js` | 330 | 8 | 4 | - | PASS |
| `L3: specs/l3-context-suspense-errors-real.tla.ts` | `ReactFiberNewContext/Suspense/Offscreen/Throw/Unwind` | 3,380 | 8 | 5 | - | PASS |
| `L4: specs/l4-commit-effects-real.tla.ts` | `ReactFiberCommitWork.js`, `ReactFiberCommitEffects.js` | 52 | 7 | 4 | - | PASS |
| `L5: specs/l5-hydration-real.tla.ts` | `ReactFiberHydrationContext.js`, `ReactFiberShellHydration.js` | 3 | 3 | 3 | - | PASS |
| `SYS: specs/react-system-real.tla.ts` | Full `ReactFiberReconciler` + `ReactClient` + `SchedulerMock` | 3,095 | 10 | 4 | - | PASS |
| `P-L0: proofs/lane-priority.proof.ts` | Unbounded lane lattice & expiration | ∞ | ∞ | 6 | 55/55 | PASS |
| `P-L1: proofs/update-queue-rebase.proof.ts` | Unbounded UpdateQueue rebasing conservation | ∞ | ∞ | 5 | 37/37 | PASS |
| `P-L2: proofs/child-lanes-bailout.proof.ts` | Unbounded `childLanes` & bailout soundness | ∞ | ∞ | 5 | 43/43 | PASS |
| `P-L4: proofs/commit-effects-order.proof.ts` | Unbounded 4-phase commit & cleanup | ∞ | ∞ | 8 | 55/55 | PASS |
| `P-TLA: proofs/ReactInvariantsProof.tla` | `EXTENDS ReactLaneAlgebra` (`tla tlapm --strict`) | ∞ | ∞ | 11 theorems | 35/35 | PASS |

**Totals:** 9 direct real-React model checks (**46,517 distinct states**, 37 invariants, 0 violations), 5 unbounded TLAPM proofs (**225/225 obligations proved**), and **4/4 real React bugs reproduced**.

## Real React Source Bugs & Subtleties Surfaced

1. **`BUG-1` — Stale Entanglement Resurrection (`packages/react-reconciler/src/ReactFiberLane.js:1030–1040`, discovered by `tla-ts` in a 6-step trace):** `markRootFinished` clears `entanglements[index(T1)]` when `T1` commits, but leaves `T1` in surviving `entanglements[index(T2)]`. On the next render of `T2`, `getEntangledLanes(root, T2)` resurrects committed `T1` (`768 = T1|T2` while `pendingLanes = 512 = T2`), and `markRootSuspended` pollutes `root.suspendedLanes` outside `root.pendingLanes`.
2. **`BUG-2` — Unreachable `OffscreenLane` Error Retry (`ReactFiberLane.js:604`):** `everythingButOffscreen & OffscreenLane` is unconditionally `0`; `getLanesToRetrySynchronouslyOnError` returns `0` instead of `OffscreenLane`.
3. **`BUG-3` — Bitwise No-Op Entanglement (`ReactFiberLane.js:430`):** `entangledLanes |= entangledLanes & DefaultLane` never entangles pending `DefaultLane` into `InputContinuousLane`.
4. **`BUG-4` — Dead `queue.shared.lanes` Reset (`ReactFiberClassUpdateQueue.js:679`):** `if (firstBaseUpdate === null)` inside `if (firstBaseUpdate !== null)` leaves stale lanes on `queue.shared.lanes` after draining.
5. **Subtle real-React invariants surfaced by `tla-ts`:** deferred ancestor `childLanes` propagation via `concurrentQueues` (`ReactFiberConcurrentUpdates.js:119–134`) and bailout `child.return === parent.alternate` on uncloned children inside a suspended `OffscreenComponent` (`ReactFiberCompleteWork.js:876`).

## Usage

```bash
cd formal
npm install
npm run verify   # Prepares 204 React modules, runs 4 bug witnesses, 9 model checks, and 5 TLAPM proofs
npm run tlapm    # Runs `tla tlapm --strict proofs/ReactInvariantsProof.tla`
```
