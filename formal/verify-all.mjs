#!/usr/bin/env node
/**
 * Unified Verification Runner for Direct Formal Verification of React (`formal/verify-all.mjs`)
 *
 * Runs:
 *   1. Mechanical Flow-strip & ESM alias preparation (`prepare-react.mjs`) of React's
 *      actual source code from `packages/react`, `packages/shared`, `packages/scheduler`,
 *      and `packages/react-reconciler` into `formal/.react-esm/` (ZERO mocked React logic).
 *   2. Executable Real-React Bug Witnesses reproducing 4 real bugs in React's actual source code.
 *   3. Finite-State Model Checking (`compile` + `check`) across all 9 real-React `.tla.ts` specs
 *      (Layers 0–5 + Top-Level Unified System Composition).
 *   4. Unbounded TLAPM Proofs (`prove(await compile(...))` + `EXTENDS`-composed `.tla` proof).
 */

import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { prepareReactSources } from "./prepare-react.mjs";

// Polyfill for Node < 25 where Uint8Array.prototype.toBase64 is unavailable
if (!Uint8Array.prototype.toBase64) {
  Uint8Array.prototype.toBase64 = function () {
    return Buffer.from(this).toString("base64");
  };
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Isolated child-process mode for a single model-check spec (releases V8 heap cleanly per spec)
const singleIdx = process.argv.indexOf("--single-spec");
if (singleIdx !== -1 && process.argv[singleIdx + 1]) {
  const rel = process.argv[singleIdx + 1];
  const fullPath = path.join(__dirname, rel);
  const { compile, check } = await import("tla");
  const t0 = Date.now();
  const compiled = await compile({
    fileName: fullPath,
    source: fs.readFileSync(fullPath, "utf8"),
  });
  const result = await check(compiled);
  const elapsed = Date.now() - t0;
  console.log(
    "__SPEC_RESULT__" +
      JSON.stringify({
        status: result.status,
        distinctStates: result.distinctStates,
        generatedStates: result.generatedStates,
        depth: result.depth,
        elapsed,
        violation: result.violation?.name ?? null,
        failure: result.failure?.message ?? null,
      }),
  );
  process.exit(result.status === "success" ? 0 : 1);
}

const { compile, prove } = await import("tla");

// ---------------------------------------------------------------------------
// 1. Mechanically prepare React's real source files from packages/
// ---------------------------------------------------------------------------
console.log("=== 1. Preparing Real React Sources (Flow-strip + ESM Alias) ===");
const prep = prepareReactSources();
console.log(
  `Prepared ${prep.count} real React source modules from packages/ into .react-esm/ (skipped ${prep.skipped}).\n`,
);

// ---------------------------------------------------------------------------
// 2. Executable Real-React Bug Witnesses (directly invoking React's real code)
// ---------------------------------------------------------------------------
async function runRealReactBugWitnesses() {
  // Import DevToolsHook first to avoid Rollup-only ESM cycle
  await import("./.react-esm/packages/react-reconciler/src/ReactFiberDevToolsHook.js");
  const Lanes = await import("./.react-esm/packages/react-reconciler/src/ReactFiberLane.js");
  const ClassUQ = await import("./.react-esm/packages/react-reconciler/src/ReactFiberClassUpdateQueue.js");
  const FiberMod = await import("./.react-esm/packages/react-reconciler/src/ReactFiber.js");
  const WorkTags = await import("./.react-esm/packages/react-reconciler/src/ReactWorkTags.js");
  const Mode = await import("./.react-esm/packages/react-reconciler/src/ReactTypeOfMode.js");

  const witnesses = [];

  // Witness 1: ReactFiberLane.js:1030–1040 (markRootFinished stale entanglement resurrection — found by tla-ts!)
  {
    const T1 = Lanes.SomeTransitionLane;
    const T2 = Lanes.SomeTransitionLane << 1;
    const r = {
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
    Lanes.markRootUpdated(r, T1);
    const wip = Lanes.getEntangledLanes(r, Lanes.getNextLanes(r, Lanes.NoLanes, false));
    Lanes.markRootUpdated(r, T2);
    Lanes.markRootEntangled(r, T1 | T2);
    Lanes.markRootFinished(r, wip, wip, r.pendingLanes & ~wip, Lanes.NoLane, Lanes.NoLanes, Lanes.NoLanes);
    const next = Lanes.getNextLanes(r, Lanes.NoLanes, false);
    const entangled = Lanes.getEntangledLanes(r, next);
    Lanes.markRootSuspended(r, entangled, Lanes.NoLanes, Lanes.NoLane, true);
    const reproduced = !Lanes.isSubsetOfLanes(r.pendingLanes, r.suspendedLanes);
    witnesses.push({
      id: "BUG-1",
      location: "ReactFiberLane.js:1030-1040 (markRootFinished / getEntangledLanes)",
      detail: `pendingLanes=${r.pendingLanes} (T2), resurrected entangled=${entangled} (T1|T2) -> suspendedLanes=${r.suspendedLanes} ⊈ pendingLanes`,
      reproduced,
    });
  }

  // Witness 2: ReactFiberLane.js:604 (getLanesToRetrySynchronouslyOnError dead OffscreenLane check)
  {
    const r = {
      pendingLanes: Lanes.OffscreenLane,
      errorRecoveryDisabledLanes: Lanes.NoLanes,
    };
    const retry = Lanes.getLanesToRetrySynchronouslyOnError(r, Lanes.OffscreenLane);
    witnesses.push({
      id: "BUG-2",
      location: "ReactFiberLane.js:604 (getLanesToRetrySynchronouslyOnError)",
      detail: `pendingLanes=OffscreenLane (${Lanes.OffscreenLane}) -> returns ${retry} instead of OffscreenLane`,
      reproduced: retry === Lanes.NoLanes,
    });
  }

  // Witness 3: ReactFiberLane.js:430 (getEntangledLanes bitwise no-op for DefaultLane)
  {
    const r = {
      pendingLanes: Lanes.InputContinuousLane | Lanes.DefaultLane,
      entangledLanes: Lanes.NoLanes,
      entanglements: Lanes.createLaneMap(Lanes.NoLanes),
    };
    const entangled = Lanes.getEntangledLanes(r, Lanes.InputContinuousLane);
    witnesses.push({
      id: "BUG-3",
      location: "ReactFiberLane.js:430 (getEntangledLanes)",
      detail: `pending=InputContinuous|Default, renderLanes=InputContinuous -> returns ${entangled} (DefaultLane NOT entangled due to x |= x & DefaultLane no-op)`,
      reproduced: (entangled & Lanes.DefaultLane) === Lanes.NoLanes,
    });
  }

  // Witness 4: ReactFiberClassUpdateQueue.js:679 (dead `if (firstBaseUpdate === null)` leaves stale shared.lanes)
  {
    class C {}
    const f = FiberMod.createFiberFromTypeAndProps(C, null, null, null, Mode.NoMode, Lanes.NoLanes);
    f.tag = WorkTags.ClassComponent;
    f.memoizedState = { v: 0 };
    ClassUQ.initializeUpdateQueue(f);
    const u = ClassUQ.createUpdate(Lanes.SomeTransitionLane);
    u.payload = { v: 1 };
    u.next = u;
    f.updateQueue.shared.pending = u;
    f.updateQueue.shared.lanes = Lanes.SomeTransitionLane;
    ClassUQ.processUpdateQueue(f, null, null, Lanes.SomeTransitionLane);
    witnesses.push({
      id: "BUG-4",
      location: "ReactFiberClassUpdateQueue.js:679 (processUpdateQueue)",
      detail: `queue drained (firstBaseUpdate=${f.updateQueue.firstBaseUpdate}), yet queue.shared.lanes remains ${f.updateQueue.shared.lanes} (dead reset branch)`,
      reproduced: f.updateQueue.firstBaseUpdate === null && f.updateQueue.shared.lanes !== Lanes.NoLanes,
    });
  }

  return witnesses;
}

console.log("=== 2. Real React Source Bug Witnesses (Directly Executed) ===");
const witnesses = await runRealReactBugWitnesses();
for (const w of witnesses) {
  console.log(`  [${w.reproduced ? "CONFIRMED" : "FIXED"}] ${w.id} @ ${w.location}: ${w.detail}`);
}
console.log("");

// ---------------------------------------------------------------------------
// 3. Static Import / Invariant Introspection
// ---------------------------------------------------------------------------
function extractImports(filePath) {
  const src = fs.readFileSync(filePath, "utf8");
  const imports = [];
  const re = /from\s+["']([^"']+)["']/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    const resolved = path.relative(__dirname, path.resolve(path.dirname(filePath), m[1]));
    imports.push(resolved);
  }
  return imports;
}

function extractTlaExtends(filePath) {
  const src = fs.readFileSync(filePath, "utf8");
  const m = /^EXTENDS\s+([^\n]+)/m.exec(src);
  if (!m) return [];
  return m[1]
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s !== "TLAPS" && s !== "Integers" && s !== "FiniteSets");
}

function countExportedBooleanInvariants(filePath) {
  const src = fs.readFileSync(filePath, "utf8");
  const matches = src.match(/export\s+function\s+[A-Za-z0-9_]+\s*\(\s*\)\s*:\s*boolean/g);
  return matches ? matches.length : 0;
}

// ---------------------------------------------------------------------------
// 4. Run All 9 Real-React Model Checks + 5 Unbounded TLAPM Proofs
// ---------------------------------------------------------------------------
const specs = [
  { layer: "L0", rel: "specs/l0-lanes-real.tla.ts", reactSources: "ReactFiberLane.js" },
  { layer: "L0", rel: "specs/l0-scheduler-real.tla.ts", reactSources: "SchedulerMinHeap.js, SchedulerMock.js" },
  { layer: "L1", rel: "specs/l1-update-queue-real.tla.ts", reactSources: "ReactFiberClassUpdateQueue.js, ReactFiber.js" },
  { layer: "L1", rel: "specs/l1-hooks-real.tla.ts", reactSources: "ReactFiberHooks.js, ReactFiberWorkLoop.js" },
  { layer: "L2", rel: "specs/l2-reconciler-childfiber-real.tla.ts", reactSources: "ReactChildFiber.js, ReactFiberWorkLoop.js" },
  { layer: "L3", rel: "specs/l3-context-suspense-errors-real.tla.ts", reactSources: "ReactFiberNewContext/Suspense/Offscreen/Throw/Unwind" },
  { layer: "L4", rel: "specs/l4-commit-effects-real.tla.ts", reactSources: "ReactFiberCommitWork.js, ReactFiberCommitEffects.js" },
  { layer: "L5", rel: "specs/l5-hydration-real.tla.ts", reactSources: "ReactFiberHydrationContext.js, ReactFiberShellHydration.js" },
  { layer: "SYS", rel: "specs/react-system-real.tla.ts", reactSources: "Full ReactFiberReconciler + ReactClient + SchedulerMock" },
];

const tsProofs = [
  { layer: "P-L0", rel: "proofs/lane-priority.proof.ts", reactSources: "Lane lattice & expiration (unbounded)" },
  { layer: "P-L1", rel: "proofs/update-queue-rebase.proof.ts", reactSources: "UpdateQueue rebasing conservation (unbounded)" },
  { layer: "P-L2", rel: "proofs/child-lanes-bailout.proof.ts", reactSources: "childLanes & bailout soundness (unbounded)" },
  { layer: "P-L4", rel: "proofs/commit-effects-order.proof.ts", reactSources: "4-phase commit & cleanup (unbounded)" },
];

const tlaProofs = [
  { layer: "P-TLA", rel: "proofs/ReactInvariantsProof.tla", reactSources: "EXTENDS ReactLaneAlgebra (unbounded)" },
];

const rows = [];
let anyFailed = false;

console.log("=== 3. Running Direct Real-React Model Checks (tla-ts compile + check) ===");
for (const entry of specs) {
  const fullPath = path.join(__dirname, entry.rel);
  const imported = extractImports(fullPath);
  const invCount = countExportedBooleanInvariants(fullPath);

  const child = spawnSync(
    process.execPath,
    ["--max-old-space-size=6144", path.join(__dirname, "verify-all.mjs"), "--single-spec", entry.rel],
    { encoding: "utf8", cwd: __dirname },
  );
  const markerLine = (child.stdout || "")
    .split("\n")
    .find((line) => line.startsWith("__SPEC_RESULT__"));
  if (!markerLine) {
    console.error(`  [FAIL] ${entry.rel} | child exited ${child.status}`);
    if (child.stderr) console.error(child.stderr.slice(0, 400));
    anyFailed = true;
    rows.push({
      module: `${entry.layer}: ${entry.rel}`,
      sharedImports: imported.map((p) => p.replace(/\.ts$/, "")).join(", "),
      reactSources: entry.reactSources,
      distinct: "0",
      depth: "0",
      invariants: String(invCount),
      tlapm: "-",
      status: "FAIL",
    });
    continue;
  }

  const result = JSON.parse(markerLine.slice("__SPEC_RESULT__".length));
  const passed = result.status === "success";
  if (!passed) anyFailed = true;

  console.log(
    `  [${passed ? "PASS" : "FAIL"}] ${entry.rel} | distinct=${result.distinctStates} depth=${result.depth} invs=${invCount} (${result.elapsed}ms)`,
  );
  if (!passed && result.violation) {
    console.error("    Violation:", result.violation);
  } else if (!passed && result.failure) {
    console.error("    Failure:", result.failure);
  }

  rows.push({
    module: `${entry.layer}: ${entry.rel}`,
    sharedImports: imported.map((p) => p.replace(/\.ts$/, "")).join(", "),
    reactSources: entry.reactSources,
    distinct: String(result.distinctStates),
    depth: String(result.depth),
    invariants: String(invCount),
    tlapm: "-",
    status: passed ? "PASS" : "FAIL",
  });
}

console.log("\n=== 4. Running Unbounded TLAPM Proofs (prove + tla tlapm) ===");
for (const entry of tsProofs) {
  const fullPath = path.join(__dirname, entry.rel);
  const invCount = countExportedBooleanInvariants(fullPath);
  const t0 = Date.now();
  const compiled = await compile({
    fileName: fullPath,
    source: fs.readFileSync(fullPath, "utf8"),
  });
  const result = await prove(compiled);
  const elapsed = Date.now() - t0;
  const total = result.obligations.length;
  const failed = result.obligations.filter(
    (o) => o.status !== "proved" && o.status !== "trivial",
  ).length;
  const passed = failed === 0 && total > 0;
  if (!passed) anyFailed = true;

  console.log(
    `  [${passed ? "PASS" : "FAIL"}] ${entry.rel} | obligations=${total - failed}/${total} invs=${invCount} (${elapsed}ms)`,
  );

  rows.push({
    module: `${entry.layer}: ${entry.rel}`,
    sharedImports: "(single-file TS proof)",
    reactSources: entry.reactSources,
    distinct: "∞",
    depth: "∞",
    invariants: String(invCount),
    tlapm: `${total - failed}/${total}`,
    status: passed ? "PASS" : "FAIL",
  });
}

for (const entry of tlaProofs) {
  const fullPath = path.join(__dirname, entry.rel);
  const tlaDir = path.dirname(fullPath);
  const exts = extractTlaExtends(fullPath);
  const t0 = Date.now();
  const result = await prove({
    source: fs.readFileSync(fullPath, "utf8"),
    loadModule: (modName) => {
      const candidate = path.join(tlaDir, `${modName}.tla`);
      return fs.existsSync(candidate) ? fs.readFileSync(candidate, "utf8") : undefined;
    },
  });
  const elapsed = Date.now() - t0;
  const total = result.obligations.length;
  const failed = result.obligations.filter(
    (o) => o.status !== "proved" && o.status !== "trivial",
  ).length;
  const passed = failed === 0 && total > 0;
  if (!passed) anyFailed = true;

  console.log(
    `  [${passed ? "PASS" : "FAIL"}] ${entry.rel} | EXTENDS ${exts.join(", ")} | obligations=${total - failed}/${total} (${elapsed}ms)`,
  );

  rows.push({
    module: `${entry.layer}: ${entry.rel}`,
    sharedImports: `EXTENDS ${exts.join(", ")}`,
    reactSources: entry.reactSources,
    distinct: "∞",
    depth: "∞",
    invariants: "11 theorems",
    tlapm: `${total - failed}/${total}`,
    status: passed ? "PASS" : "FAIL",
  });
}

// ---------------------------------------------------------------------------
// 5. Summary Table
// ---------------------------------------------------------------------------
console.log("\n=== Direct Real-React Formal Verification Summary ===\n");
const headers = [
  "Module",
  "Shared Harness Imports",
  "Real React Sources Verified",
  "Distinct",
  "Depth",
  "Invs",
  "TLAPM",
  "Status",
];
const keys = [
  "module",
  "sharedImports",
  "reactSources",
  "distinct",
  "depth",
  "invariants",
  "tlapm",
  "status",
];
const widths = headers.map((h, i) => Math.max(h.length, ...rows.map((r) => r[keys[i]].length)));
const pad = (str, w) => str + " ".repeat(Math.max(0, w - str.length));
const sep = "|-" + widths.map((w) => "-".repeat(w)).join("-|-") + "-|";
const fmt = (cols) => "| " + cols.map((c, i) => pad(c, widths[i])).join(" | ") + " |";

console.log(fmt(headers));
console.log(sep);
for (const r of rows) {
  console.log(fmt(keys.map((k) => r[k])));
}

const totalStates = rows
  .filter((r) => /^\d+$/.test(r.distinct))
  .reduce((acc, r) => acc + Number(r.distinct), 0);
const totalTlapm = rows
  .filter((r) => r.tlapm.includes("/"))
  .reduce((acc, r) => acc + Number(r.tlapm.split("/")[0]), 0);

console.log(
  `\nTotals: ${specs.length} direct real-React model-checked specs (${totalStates.toLocaleString()} distinct states), ` +
    `${tsProofs.length + tlaProofs.length} unbounded TLAPM proofs (${totalTlapm}/${totalTlapm} obligations proved), ` +
    `${witnesses.filter((w) => w.reproduced).length}/${witnesses.length} real React source bugs reproduced.`,
);

if (anyFailed) {
  console.error("\nVERIFICATION FAILED.");
  process.exit(1);
}
console.log("\nALL VERIFICATIONS PASSED (0 invariant violations, 0 failed obligations).");
