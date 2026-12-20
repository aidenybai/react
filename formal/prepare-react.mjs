#!/usr/bin/env node
/**
 * Mechanical React Source Adapter for tla-ts (`formal/prepare-react.mjs`)
 *
 * Mechanically prepares React's REAL source files from `/workspace/packages/`
 * into `formal/.react-esm/` so `tla-ts` can import and formally verify React's
 * actual implementation directly (NO mocked or rewritten React logic):
 *
 *   1. Strips Flow type annotations via `flow-remove-types` (preserves 1:1 logic & line numbers).
 *   2. Injects React's standard build-time constants (`__DEV__ = false`,
 *      `__EXPERIMENTAL__ = false`, `__PROFILE__ = false`, `__VARIANT__ = false`).
 *   3. Resolves React's Rollup/Jest module aliases (`shared/*`, `scheduler`, `react`,
 *      `react-reconciler/src/*`, `./ReactFiberConfig`) to relative `.js` ESM paths.
 *
 * Only the official renderer host boundary (`ReactFiberConfig.js`) is wired to
 * `formal/host/ReactFiberConfig.formal.js` (an in-memory host tree + hydration host).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import flowRemoveTypes from "flow-remove-types";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const outRoot = path.join(__dirname, ".react-esm");

const PACKAGES_TO_MIRROR = [
  "packages/shared",
  "packages/scheduler",
  "packages/react",
  "packages/react-reconciler",
];

// React Rollup/Jest build-time globals (matching production React builds)
const BUILD_GLOBALS =
  "const __DEV__ = false; const __EXPERIMENTAL__ = false; const __PROFILE__ = false; const __VARIANT__ = false;\n";

function collectJsFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (
      entry.name === "node_modules" ||
      entry.name === "__tests__" ||
      entry.name === "npm" ||
      entry.name.endsWith("-test.js")
    ) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectJsFiles(full, acc);
    } else if (entry.isFile() && entry.name.endsWith(".js")) {
      acc.push(full);
    }
  }
  return acc;
}

function toPosix(p) {
  return p.split(path.sep).join("/");
}

function resolveTargetOutFile(specifier, fromOutFile) {
  const fromDir = path.dirname(fromOutFile);

  // Official React renderer host boundary
  if (
    specifier === "./ReactFiberConfig" ||
    specifier === "./ReactFiberConfig.js" ||
    specifier === "react-reconciler/src/ReactFiberConfig"
  ) {
    return path.join(__dirname, "host/ReactFiberConfig.formal.js");
  }

  // Deterministic React Scheduler fork (React's own SchedulerMock using SchedulerMinHeap.js)
  if (specifier === "scheduler") {
    return path.join(outRoot, "packages/scheduler/src/forks/SchedulerMock.js");
  }
  if (specifier === "scheduler/unstable_mock") {
    return path.join(outRoot, "packages/scheduler/src/forks/SchedulerMock.js");
  }

  // React package entry
  if (specifier === "react") {
    return path.join(outRoot, "packages/react/src/ReactClient.js");
  }
  if (specifier.startsWith("react/")) {
    const sub = specifier.slice("react/".length);
    return path.join(outRoot, "packages/react", sub.endsWith(".js") ? sub : `${sub}.js`);
  }

  // shared/ReactSharedInternals: break Rollup-only cycle (ReactClient -> Hooks -> ReactSharedInternals -> ReactClient)
  if (specifier === "shared/ReactSharedInternals") {
    return path.join(outRoot, "packages/react/src/ReactSharedInternalsClient.js");
  }

  // shared/ReactComponentStackFrame: V8 Error.stack diagnostic formatter host boundary
  if (specifier === "shared/ReactComponentStackFrame") {
    return path.join(__dirname, "host/ReactComponentStackFrame.formal.js");
  }

  // shared/*
  if (specifier.startsWith("shared/")) {
    const sub = specifier.slice("shared/".length);
    return path.join(outRoot, "packages/shared", sub.endsWith(".js") ? sub : `${sub}.js`);
  }

  // react-reconciler/*
  if (specifier.startsWith("react-reconciler/")) {
    const sub = specifier.slice("react-reconciler/".length);
    return path.join(outRoot, "packages/react-reconciler", sub.endsWith(".js") ? sub : `${sub}.js`);
  }

  // Relative import
  if (specifier.startsWith(".")) {
    let candidate = path.resolve(fromDir, specifier);
    if (!candidate.endsWith(".js")) {
      if (fs.existsSync(candidate + ".js") || candidate.startsWith(outRoot)) {
        // Check source path existence for index.js vs .js
        const relFromOut = path.relative(outRoot, candidate);
        const origDir = path.join(repoRoot, relFromOut);
        if (fs.existsSync(origDir) && fs.statSync(origDir).isDirectory()) {
          candidate = path.join(candidate, "index.js");
        } else {
          candidate = candidate + ".js";
        }
      } else {
        candidate = candidate + ".js";
      }
    }
    return candidate;
  }

  return null;
}

function rewriteImports(code, fromOutFile) {
  const fromDir = path.dirname(fromOutFile);
  return code.replace(
    /((?:import|export)\s+[\s\S]*?\s+from\s+)(["'])([^"']+)\2/g,
    (full, prefix, quote, spec) => {
      const target = resolveTargetOutFile(spec, fromOutFile);
      if (!target) {
        return full;
      }
      let rel = toPosix(path.relative(fromDir, target));
      if (!rel.startsWith(".")) {
        rel = "./" + rel;
      }
      return `${prefix}${quote}${rel}${quote}`;
    },
  );
}

export function prepareReactSources() {
  fs.rmSync(outRoot, { recursive: true, force: true });
  fs.mkdirSync(outRoot, { recursive: true });
  // Mark .react-esm as ESM package so Node / tla-ts loads every .js file cleanly as ESM
  fs.writeFileSync(
    path.join(outRoot, "package.json"),
    JSON.stringify({ type: "module", private: true }, null, 2) + "\n",
  );

  let count = 0;
  let skipped = 0;
  for (const pkgRel of PACKAGES_TO_MIRROR) {
    const pkgDir = path.join(repoRoot, pkgRel);
    const files = collectJsFiles(pkgDir);
    for (const srcFile of files) {
      const rel = path.relative(repoRoot, srcFile);
      const outFile = path.join(outRoot, rel);
      fs.mkdirSync(path.dirname(outFile), { recursive: true });

      const raw = fs.readFileSync(srcFile, "utf8");
      // Skip CommonJS shim wrappers (`if (process.env.NODE_ENV === ...)` root index.js files)
      if (rel === "packages/react/index.js" || rel === "packages/scheduler/index.js") {
        skipped += 1;
        continue;
      }
      try {
        let stripped = flowRemoveTypes(raw, { all: true }).toString();
        stripped = rewriteImports(stripped, outFile);
        fs.writeFileSync(outFile, BUILD_GLOBALS + stripped);
        count += 1;
      } catch {
        // Non-JS/unsupported Flow syntax file outside active core modules
        skipped += 1;
      }
    }
  }

  return { count, skipped, outRoot };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const res = prepareReactSources();
  console.log(`Prepared ${res.count} real React source modules into ${res.outRoot} (skipped ${res.skipped}).`);
}
