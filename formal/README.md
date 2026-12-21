# `formal/`

Direct formal verification of React core (`packages/react`, `packages/react-reconciler`, `packages/scheduler`, `packages/shared`) and React Compiler (`compiler/packages/babel-plugin-react-compiler`, `compiler/packages/react-compiler-runtime`) using [`tla-ts`](https://github.com/aidenybai/tla-ts) and `tla tlapm`.

## Layout

- `prepare-react.mjs` — Prepares 204 Flow-stripped React modules (`packages/`) and 131 TypeScript-transpiled React Compiler modules (`compiler/packages/`) into gitignored `.react-esm/`.
- `host/` — Minimal host-only boundaries:
  - `ReactFiberConfig.formal.js` — Official renderer host DOM/hydration contract.
  - `ReactComponentStackFrame.formal.js` — V8 `Error.stack` diagnostic formatter.
  - `crypto.formal.js`, `pretty-format.formal.js`, `babel-host.formal.js`, `zod-passthrough.formal.js` — Diagnostic/config-schema host boundaries for React Compiler (no compiler pass logic is shimmed).
- `lib/` — Shared TypeScript types (`types.ts`), direct re-export hubs (`lanes-imports.ts`, `scheduler-imports.ts`, `reconciler-harness.ts`, `compiler-harness.ts`), and invariant walkers (`fiber-invariants.ts`, `compiler-invariants.ts`).
- `specs/` — 13 direct real-source `.tla.ts` specs: 9 for React core (Layers 0–5 + unified system) and 4 for React Compiler (HIR/SSA, Inference/ReactiveScopes, Validation, and `react-compiler-runtime` inside the real reconciler).
- `proofs/` — 12 unbounded TLAPM proof modules proved directly via `tla tlapm --strict` (10 `.proof.ts` modules + `ReactInvariantsProof.tla` `EXTENDS ReactLaneAlgebra` + `ReactCompilerProof.tla`).
- `bug-witnesses.mjs` / `verify-all.mjs` — Executable witnesses for 4 real React bugs and unified verification runner.

## Commands

```bash
cd formal
npm install
npm run typecheck
npm run tlapm     # Runs `tla tlapm --strict` across all 12 unbounded proof modules (450/450 obligations)
npm run verify    # Prepares 335 modules, runs 4 bug witnesses, 13 model checks, and all 12 TLAPM proofs
```

## Results

| Module | Real Sources / Proof Target | Distinct | Depth | Invs / Theorems | TLAPM | Status |
|---|---|---:|---:|---:|---:|---|
| `specs/l0-lanes-real.tla.ts` | `ReactFiberLane.js` | 17,430 | 28 | 5 | - | PASS |
| `specs/l0-scheduler-real.tla.ts` | `SchedulerMinHeap.js`, `SchedulerMock.js` | 17,344 | 15 | 4 | - | PASS |
| `specs/l1-update-queue-real.tla.ts` | `ReactFiberClassUpdateQueue.js`, `ReactFiber.js` | 288 | 8 | 4 | - | PASS |
| `specs/l1-hooks-real.tla.ts` | `ReactFiberHooks.js`, `ReactFiberWorkLoop.js` | 4,595 | 12 | 4 | - | PASS |
| `specs/l2-reconciler-childfiber-real.tla.ts` | `ReactChildFiber.js`, `ReactFiberWorkLoop.js` | 330 | 8 | 4 | - | PASS |
| `specs/l3-context-suspense-errors-real.tla.ts` | `ReactFiberNewContext/Suspense/Offscreen/Throw/Unwind` | 3,380 | 8 | 5 | - | PASS |
| `specs/l4-commit-effects-real.tla.ts` | `ReactFiberCommitWork.js`, `ReactFiberCommitEffects.js` | 52 | 7 | 4 | - | PASS |
| `specs/l5-hydration-real.tla.ts` | `ReactFiberHydrationContext.js`, `ReactFiberShellHydration.js` | 3 | 3 | 3 | - | PASS |
| `specs/react-system-real.tla.ts` | Full `ReactFiberReconciler` + `ReactClient` + `SchedulerMock` | 3,095 | 10 | 4 | - | PASS |
| `specs/c0-compiler-hir-ssa-real.tla.ts` | Compiler: `DisjointSet`, `Dominator`, `EnterSSA`, `EliminateRedundantPhi`, `ConstantPropagation` | 105 | 7 | 4 | - | PASS |
| `specs/c1-compiler-inference-scopes-real.tla.ts` | Compiler: `InferTypes`, `AliasingEffects`, `MutableRanges`, `ReactiveScopes`, `BuildReactiveFunction` | 9 | 5 | 3 | - | PASS |
| `specs/c2-compiler-validation-real.tla.ts` | Compiler: `ValidateHooksUsage`, `ValidateNoCapitalizedCalls`, `ValidateNoRefAccessInRender` | 26 | 5 | 2 | - | PASS |
| `specs/c3-compiler-runtime-memo-real.tla.ts` | Compiler: `react-compiler-runtime` `c()` inside real `ReactFiberReconciler` | 76 | 7 | 3 | - | PASS |
| `proofs/ReactInvariantsProof.tla` | `EXTENDS ReactLaneAlgebra` (`tla tlapm --strict`) | ∞ | ∞ | 11 theorems | 35/35 | PASS |
| `proofs/ReactCompilerProof.tla` | Compiler SSA, mutable range & scope deps (`tla tlapm --strict`) | ∞ | ∞ | 3 theorems | 21/21 | PASS |
| `proofs/lane-priority.proof.ts` | Unbounded lane lattice & expiration (`tla tlapm --strict`) | ∞ | ∞ | 6 | 55/55 | PASS |
| `proofs/scheduler-min-heap.proof.ts` | Unbounded scheduler queues & conservation (`tla tlapm --strict`) | ∞ | ∞ | 3 | 43/43 | PASS |
| `proofs/update-queue-rebase.proof.ts` | Unbounded UpdateQueue rebasing conservation (`tla tlapm --strict`) | ∞ | ∞ | 5 | 37/37 | PASS |
| `proofs/external-store-tearing.proof.ts` | Unbounded `useSyncExternalStore` zero-tearing (`tla tlapm --strict`) | ∞ | ∞ | 2 | 25/25 | PASS |
| `proofs/child-lanes-bailout.proof.ts` | Unbounded `childLanes` & bailout soundness (`tla tlapm --strict`) | ∞ | ∞ | 5 | 43/43 | PASS |
| `proofs/suspense-error-unwind.proof.ts` | Unbounded Activity & ErrorBoundary unwind (`tla tlapm --strict`) | ∞ | ∞ | 4 | 46/46 | PASS |
| `proofs/commit-effects-order.proof.ts` | Unbounded 4-phase commit & cleanup (`tla tlapm --strict`) | ∞ | ∞ | 8 | 55/55 | PASS |
| `proofs/ssr-selective-hydration.proof.ts` | Unbounded streaming hydration & event replay (`tla tlapm --strict`) | ∞ | ∞ | 2 | 31/31 | PASS |
| `proofs/compiler-ssa-scopes.proof.ts` | Unbounded Compiler SSA & scope deps (`tla tlapm --strict`) | ∞ | ∞ | 4 | 34/34 | PASS |
| `proofs/compiler-memo-cache.proof.ts` | Unbounded Compiler `useMemoCache` `$[i]` soundness (`tla tlapm --strict`) | ∞ | ∞ | 3 | 25/25 | PASS |

## Real React Bugs Confirmed (`bug-witnesses.mjs`)

1. `ReactFiberLane.js:1030-1040` (`markRootFinished` / `getEntangledLanes`) — stale committed lane bits remain in surviving `entanglements[i]`, resurrecting committed lanes into `suspendedLanes` (`768 ⊈ 512`), discovered by `tla-ts` in a 6-step trace.
2. `ReactFiberLane.js:604` (`getLanesToRetrySynchronouslyOnError`) — `everythingButOffscreen & OffscreenLane` is unconditionally `0`, returning `0` instead of `OffscreenLane`.
3. `ReactFiberLane.js:430` (`getEntangledLanes`) — `entangledLanes |= entangledLanes & DefaultLane` is a bitwise no-op (`x | (x & y) === x`).
4. `ReactFiberClassUpdateQueue.js:679` (`processUpdateQueue`) — dead `if (firstBaseUpdate === null)` inside `if (firstBaseUpdate !== null)` leaves stale lanes on `queue.shared.lanes`.
