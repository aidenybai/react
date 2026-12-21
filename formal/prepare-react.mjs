#!/usr/bin/env node
/**
 * Mechanically prepares React's real source files from `packages/` into
 * `formal/.react-esm/` for direct verification in `tla-ts`:
 *   1. Strips Flow annotations via `flow-remove-types`.
 *   2. Injects React's standard production build globals (`__DEV__`, etc.).
 *   3. Rewrites React's module aliases to relative ESM paths, wiring ONLY the
 *      renderer host boundary (`ReactFiberConfig`) and V8 stack formatter
 *      (`ReactComponentStackFrame`) to `formal/host/`.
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

const IGNORED_ENTRIES = new Set(["node_modules", "__tests__", "npm"]);
const CJS_ENTRY_SHIMS = new Set([
  "packages/react/index.js",
  "packages/scheduler/index.js",
]);

const BUILD_GLOBALS =
  "const __DEV__ = false; const __EXPERIMENTAL__ = false; const __PROFILE__ = false; const __VARIANT__ = false;\n";

const EXACT_ALIASES = new Map([
  ["./ReactFiberConfig", path.join(__dirname, "host/ReactFiberConfig.formal.js")],
  ["./ReactFiberConfig.js", path.join(__dirname, "host/ReactFiberConfig.formal.js")],
  ["react-reconciler/src/ReactFiberConfig", path.join(__dirname, "host/ReactFiberConfig.formal.js")],
  ["scheduler", path.join(outRoot, "packages/scheduler/src/forks/SchedulerMock.js")],
  ["scheduler/unstable_mock", path.join(outRoot, "packages/scheduler/src/forks/SchedulerMock.js")],
  ["react", path.join(outRoot, "packages/react/src/ReactClient.js")],
  // Breaks Rollup-only ESM cycle: ReactClient -> Hooks -> ReactSharedInternals -> ReactClient
  ["shared/ReactSharedInternals", path.join(outRoot, "packages/react/src/ReactSharedInternalsClient.js")],
  // Diagnostic V8 Error.stack formatter boundary (tla-ts does not synthesize V8 stack positions)
  ["shared/ReactComponentStackFrame", path.join(__dirname, "host/ReactComponentStackFrame.formal.js")],
]);

const PREFIX_ALIASES = [
  ["react/", path.join(outRoot, "packages/react")],
  ["shared/", path.join(outRoot, "packages/shared")],
  ["react-reconciler/", path.join(outRoot, "packages/react-reconciler")],
];

function collectJsFiles(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_ENTRIES.has(entry.name) || entry.name.endsWith("-test.js")) {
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

function withJsExt(filePath) {
  return filePath.endsWith(".js") ? filePath : `${filePath}.js`;
}

function resolveTarget(specifier, fromOutFile) {
  const exact = EXACT_ALIASES.get(specifier);
  if (exact) {
    return exact;
  }

  for (const [prefix, targetRoot] of PREFIX_ALIASES) {
    if (specifier.startsWith(prefix)) {
      return withJsExt(path.join(targetRoot, specifier.slice(prefix.length)));
    }
  }

  if (specifier.startsWith(".")) {
    const candidate = path.resolve(path.dirname(fromOutFile), specifier);
    if (candidate.endsWith(".js")) {
      return candidate;
    }
    const origDir = path.join(repoRoot, path.relative(outRoot, candidate));
    if (fs.existsSync(origDir) && fs.statSync(origDir).isDirectory()) {
      return path.join(candidate, "index.js");
    }
    return `${candidate}.js`;
  }

  return null;
}

function rewriteImports(code, fromOutFile) {
  const fromDir = path.dirname(fromOutFile);
  return code.replace(
    /((?:import|export)\s+[\s\S]*?\s+from\s+)(["'])([^"']+)\2/g,
    (full, prefix, quote, specifier) => {
      const target = resolveTarget(specifier, fromOutFile);
      if (!target) {
        return full;
      }
      const rel = path.relative(fromDir, target).split(path.sep).join("/");
      return `${prefix}${quote}${rel.startsWith(".") ? rel : `./${rel}`}${quote}`;
    },
  );
}

export function prepareReactSources() {
  fs.rmSync(outRoot, { recursive: true, force: true });
  fs.mkdirSync(outRoot, { recursive: true });
  fs.writeFileSync(
    path.join(outRoot, "package.json"),
    JSON.stringify({ type: "module", private: true }, null, 2) + "\n",
  );

  let count = 0;
  let skipped = 0;

  for (const pkgRel of PACKAGES_TO_MIRROR) {
    for (const srcFile of collectJsFiles(path.join(repoRoot, pkgRel))) {
      const rel = path.relative(repoRoot, srcFile);
      if (CJS_ENTRY_SHIMS.has(rel)) {
        skipped += 1;
        continue;
      }
      const outFile = path.join(outRoot, rel);
      fs.mkdirSync(path.dirname(outFile), { recursive: true });
      try {
        const stripped = flowRemoveTypes(fs.readFileSync(srcFile, "utf8"), { all: true }).toString();
        fs.writeFileSync(outFile, BUILD_GLOBALS + rewriteImports(stripped, outFile));
        count += 1;
      } catch {
        skipped += 1;
      }
    }
  }

  return { count, skipped, outRoot };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { count, skipped } = prepareReactSources();
  console.log(`Prepared ${count} real React source modules into ${outRoot} (skipped ${skipped}).`);
}
