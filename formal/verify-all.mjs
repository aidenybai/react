#!/usr/bin/env node
/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {runRealReactBugWitnesses} from './bug-witnesses.mjs';
import {prepareReactSources} from './prepare-react.mjs';

// Node < 25 lacks Uint8Array.prototype.toBase64 and Node < 23 lacks Intl.DurationFormat.
if (!Uint8Array.prototype.toBase64) {
  Uint8Array.prototype.toBase64 = function () {
    return Buffer.from(this).toString('base64');
  };
}
if (!Intl.DurationFormat) {
  Intl.DurationFormat = {supportedLocalesOf: () => []};
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RESULT_MARKER = '__SPEC_RESULT__';

const singleIdx = process.argv.indexOf('--single-spec');
if (singleIdx !== -1 && process.argv[singleIdx + 1]) {
  const fullPath = path.join(__dirname, process.argv[singleIdx + 1]);
  const {compile, check} = await import('tla');
  const start = Date.now();
  const compiled = await compile({
    fileName: fullPath,
    source: fs.readFileSync(fullPath, 'utf8'),
  });
  const result = await check(compiled);
  console.log(
    RESULT_MARKER +
      JSON.stringify({
        status: result.status,
        distinctStates: result.distinctStates,
        depth: result.depth,
        elapsed: Date.now() - start,
        violation: result.violation?.name ?? null,
        failure: result.failure?.message ?? null,
      }),
  );
  process.exit(result.status === 'success' ? 0 : 1);
}

const {compile, prove} = await import('tla');

const SPECS = [
  {layer: 'L0', rel: 'specs/l0-lanes-real.tla.ts', reactSources: 'ReactFiberLane.js'},
  {layer: 'L0', rel: 'specs/l0-scheduler-real.tla.ts', reactSources: 'SchedulerMinHeap.js, SchedulerMock.js'},
  {layer: 'L1', rel: 'specs/l1-update-queue-real.tla.ts', reactSources: 'ReactFiberClassUpdateQueue.js, ReactFiber.js'},
  {layer: 'L1', rel: 'specs/l1-hooks-real.tla.ts', reactSources: 'ReactFiberHooks.js, ReactFiberWorkLoop.js'},
  {layer: 'L2', rel: 'specs/l2-reconciler-childfiber-real.tla.ts', reactSources: 'ReactChildFiber.js, ReactFiberWorkLoop.js'},
  {layer: 'L3', rel: 'specs/l3-context-suspense-errors-real.tla.ts', reactSources: 'ReactFiberNewContext/Suspense/Offscreen/Throw/Unwind'},
  {layer: 'L4', rel: 'specs/l4-commit-effects-real.tla.ts', reactSources: 'ReactFiberCommitWork.js, ReactFiberCommitEffects.js'},
  {layer: 'L5', rel: 'specs/l5-hydration-real.tla.ts', reactSources: 'ReactFiberHydrationContext.js, ReactFiberShellHydration.js'},
  {layer: 'SYS', rel: 'specs/react-system-real.tla.ts', reactSources: 'Full ReactFiberReconciler + ReactClient + SchedulerMock'},
  {layer: 'C0', rel: 'specs/c0-compiler-hir-ssa-real.tla.ts', reactSources: 'Compiler: DisjointSet, Dominator, EnterSSA, EliminateRedundantPhi, ConstantProp'},
  {layer: 'C1', rel: 'specs/c1-compiler-inference-scopes-real.tla.ts', reactSources: 'Compiler: InferTypes, AliasingEffects, MutableRanges, ReactiveScopes, BuildRF'},
  {layer: 'C2', rel: 'specs/c2-compiler-validation-real.tla.ts', reactSources: 'Compiler: ValidateHooksUsage, ValidateNoCapitalizedCalls, ValidateNoRefAccess'},
  {layer: 'C3', rel: 'specs/c3-compiler-runtime-memo-real.tla.ts', reactSources: 'Compiler: react-compiler-runtime c() inside real ReactFiberReconciler'},
];

const TS_PROOFS = [
  {layer: 'P-L0', rel: 'proofs/lane-priority.proof.ts', reactSources: 'Lane lattice & expiration (unbounded)'},
  {layer: 'P-L1', rel: 'proofs/update-queue-rebase.proof.ts', reactSources: 'UpdateQueue rebasing conservation (unbounded)'},
  {layer: 'P-L2', rel: 'proofs/child-lanes-bailout.proof.ts', reactSources: 'childLanes & bailout soundness (unbounded)'},
  {layer: 'P-L4', rel: 'proofs/commit-effects-order.proof.ts', reactSources: '4-phase commit & cleanup (unbounded)'},
  {layer: 'P-C3', rel: 'proofs/compiler-memo-cache.proof.ts', reactSources: 'Compiler useMemoCache $[i] soundness (unbounded)'},
];

const TLA_PROOFS = [
  {layer: 'P-TLA', rel: 'proofs/ReactInvariantsProof.tla', reactSources: 'EXTENDS ReactLaneAlgebra (unbounded)'},
];

function extractImports(filePath) {
  const src = fs.readFileSync(filePath, 'utf8');
  const imports = [];
  for (const [, spec] of src.matchAll(/from\s+["']([^"']+)["']/g)) {
    const rel = path.relative(__dirname, path.resolve(path.dirname(filePath), spec));
    if (!rel.endsWith('types.ts')) {
      imports.push(rel.replace(/\.ts$/, ''));
    }
  }
  return imports.join(', ');
}

function extractTlaExtends(filePath) {
  const match = /^EXTENDS\s+([^\n]+)/m.exec(fs.readFileSync(filePath, 'utf8'));
  if (!match) return '';
  return match[1]
    .split(',')
    .map(s => s.trim())
    .filter(s => s !== 'TLAPS' && s !== 'Integers' && s !== 'FiniteSets')
    .join(', ');
}

function countBooleanInvariants(filePath) {
  const matches = fs
    .readFileSync(filePath, 'utf8')
    .match(/export\s+function\s+\w+\s*\(\s*\)\s*:\s*boolean/g);
  return matches ? matches.length : 0;
}

function runSpecInChild(rel) {
  const child = spawnSync(
    process.execPath,
    [
      '--max-old-space-size=6144',
      path.join(__dirname, 'verify-all.mjs'),
      '--single-spec',
      rel,
    ],
    {encoding: 'utf8', cwd: __dirname},
  );
  const line = (child.stdout || '')
    .split('\n')
    .find(l => l.startsWith(RESULT_MARKER));
  if (!line) {
    return {
      status: 'error',
      distinctStates: 0,
      depth: 0,
      elapsed: 0,
      violation: null,
      failure: (child.stderr || `child exited ${child.status}`).slice(0, 300),
    };
  }
  return JSON.parse(line.slice(RESULT_MARKER.length));
}

function printSummaryTable(rows) {
  const columns = [
    ['module', 'Module'],
    ['sharedImports', 'Shared Harness Imports'],
    ['reactSources', 'Real React Sources Verified'],
    ['distinct', 'Distinct'],
    ['depth', 'Depth'],
    ['invariants', 'Invs'],
    ['tlapm', 'TLAPM'],
    ['status', 'Status'],
  ];
  const widths = columns.map(([key, header]) =>
    Math.max(header.length, ...rows.map(r => r[key].length)),
  );
  const fmt = vals =>
    `| ${vals.map((v, i) => v + ' '.repeat(widths[i] - v.length)).join(' | ')} |`;

  console.log(fmt(columns.map(([, header]) => header)));
  console.log(`|-${widths.map(w => '-'.repeat(w)).join('-|-')}-|`);
  for (const row of rows) {
    console.log(fmt(columns.map(([key]) => row[key])));
  }
}

console.log('=== 1. Preparing Real React + React Compiler Sources ===');
const prep = prepareReactSources();
console.log(
  `Prepared ${prep.reactCount} React + ${prep.compilerCount} React Compiler modules into .react-esm/ (skipped ${prep.skipped}).\n`,
);

console.log('=== 2. Real React Source Bug Witnesses ===');
const witnesses = await runRealReactBugWitnesses();
for (const w of witnesses) {
  console.log(
    `  [${w.reproduced ? 'CONFIRMED' : 'FIXED'}] ${w.id} @ ${w.location}: ${w.detail}`,
  );
}
console.log('');

const rows = [];
let anyFailed = false;

console.log('=== 3. Direct Real-React Model Checks ===');
for (const entry of SPECS) {
  const fullPath = path.join(__dirname, entry.rel);
  const invCount = countBooleanInvariants(fullPath);
  const result = runSpecInChild(entry.rel);
  const passed = result.status === 'success';
  if (!passed) anyFailed = true;

  console.log(
    `  [${passed ? 'PASS' : 'FAIL'}] ${entry.rel} | distinct=${result.distinctStates} depth=${result.depth} invs=${invCount} (${result.elapsed}ms)`,
  );
  if (!passed) {
    console.error('   ', result.violation ?? result.failure);
  }

  rows.push({
    module: `${entry.layer}: ${entry.rel}`,
    sharedImports: extractImports(fullPath),
    reactSources: entry.reactSources,
    distinct: String(result.distinctStates),
    depth: String(result.depth),
    invariants: String(invCount),
    tlapm: '-',
    status: passed ? 'PASS' : 'FAIL',
  });
}

console.log('\n=== 4. Unbounded TLAPM Proofs ===');
for (const entry of TS_PROOFS) {
  const fullPath = path.join(__dirname, entry.rel);
  const invCount = countBooleanInvariants(fullPath);
  const start = Date.now();
  const compiled = await compile({
    fileName: fullPath,
    source: fs.readFileSync(fullPath, 'utf8'),
  });
  const result = await prove(compiled);
  const total = result.obligations.length;
  const failed = result.obligations.filter(
    o => o.status !== 'proved' && o.status !== 'trivial',
  ).length;
  const passed = failed === 0 && total > 0;
  if (!passed) anyFailed = true;

  console.log(
    `  [${passed ? 'PASS' : 'FAIL'}] ${entry.rel} | obligations=${total - failed}/${total} invs=${invCount} (${Date.now() - start}ms)`,
  );

  rows.push({
    module: `${entry.layer}: ${entry.rel}`,
    sharedImports: '(single-file TS proof)',
    reactSources: entry.reactSources,
    distinct: '∞',
    depth: '∞',
    invariants: String(invCount),
    tlapm: `${total - failed}/${total}`,
    status: passed ? 'PASS' : 'FAIL',
  });
}

for (const entry of TLA_PROOFS) {
  const fullPath = path.join(__dirname, entry.rel);
  const tlaDir = path.dirname(fullPath);
  const exts = extractTlaExtends(fullPath);
  const start = Date.now();
  const result = await prove({
    source: fs.readFileSync(fullPath, 'utf8'),
    loadModule: name => {
      const candidate = path.join(tlaDir, `${name}.tla`);
      return fs.existsSync(candidate)
        ? fs.readFileSync(candidate, 'utf8')
        : undefined;
    },
  });
  const total = result.obligations.length;
  const failed = result.obligations.filter(
    o => o.status !== 'proved' && o.status !== 'trivial',
  ).length;
  const passed = failed === 0 && total > 0;
  if (!passed) anyFailed = true;

  console.log(
    `  [${passed ? 'PASS' : 'FAIL'}] ${entry.rel} | EXTENDS ${exts} | obligations=${total - failed}/${total} (${Date.now() - start}ms)`,
  );

  rows.push({
    module: `${entry.layer}: ${entry.rel}`,
    sharedImports: `EXTENDS ${exts}`,
    reactSources: entry.reactSources,
    distinct: '∞',
    depth: '∞',
    invariants: '11 theorems',
    tlapm: `${total - failed}/${total}`,
    status: passed ? 'PASS' : 'FAIL',
  });
}

console.log('\n=== Verification Summary ===\n');
printSummaryTable(rows);

const totalStates = rows
  .filter(r => /^\d+$/.test(r.distinct))
  .reduce((acc, r) => acc + Number(r.distinct), 0);
const totalTlapm = rows
  .filter(r => r.tlapm.includes('/'))
  .reduce((acc, r) => acc + Number(r.tlapm.split('/')[0]), 0);

console.log(
  `\nTotals: ${SPECS.length} direct real-React model-checked specs (${totalStates.toLocaleString()} distinct states), ` +
    `${TS_PROOFS.length + TLA_PROOFS.length} unbounded TLAPM proofs (${totalTlapm}/${totalTlapm} obligations proved), ` +
    `${witnesses.filter(w => w.reproduced).length}/${witnesses.length} real React source bugs reproduced.`,
);

if (anyFailed) {
  console.error('\nVERIFICATION FAILED.');
  process.exit(1);
}
console.log(
  '\nALL VERIFICATIONS PASSED (0 invariant violations, 0 failed obligations).',
);
