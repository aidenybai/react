#!/usr/bin/env node
/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import flowRemoveTypes from 'flow-remove-types';
import ts from '@typescript/typescript6';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const outRoot = path.join(__dirname, '.react-esm');

const FLOW_PACKAGES = [
  'packages/shared',
  'packages/scheduler',
  'packages/react',
  'packages/react-reconciler',
];

const COMPILER_PACKAGES = [
  'compiler/packages/babel-plugin-react-compiler/src',
  'compiler/packages/react-compiler-runtime/src',
];

const IGNORED_ENTRIES = new Set(['node_modules', '__tests__', 'npm']);
const CJS_ENTRY_SHIMS = new Set([
  'packages/react/index.js',
  'packages/scheduler/index.js',
]);

const BUILD_GLOBALS =
  'const __DEV__ = false; const __EXPERIMENTAL__ = false; const __PROFILE__ = false; const __VARIANT__ = false;\n';

const EXACT_ALIASES = new Map([
  [
    './ReactFiberConfig',
    path.join(__dirname, 'host/ReactFiberConfig.formal.js'),
  ],
  [
    './ReactFiberConfig.js',
    path.join(__dirname, 'host/ReactFiberConfig.formal.js'),
  ],
  [
    'react-reconciler/src/ReactFiberConfig',
    path.join(__dirname, 'host/ReactFiberConfig.formal.js'),
  ],
  [
    'scheduler',
    path.join(outRoot, 'packages/scheduler/src/forks/SchedulerMock.js'),
  ],
  [
    'scheduler/unstable_mock',
    path.join(outRoot, 'packages/scheduler/src/forks/SchedulerMock.js'),
  ],
  ['react', path.join(outRoot, 'packages/react/src/ReactClient.js')],
  // Breaks Rollup-only ESM cycle: ReactClient -> Hooks -> ReactSharedInternals -> ReactClient.
  [
    'shared/ReactSharedInternals',
    path.join(outRoot, 'packages/react/src/ReactSharedInternalsClient.js'),
  ],
  // tla-ts does not synthesize V8 Error.stack frame positions used by ReactComponentStackFrame.
  [
    'shared/ReactComponentStackFrame',
    path.join(__dirname, 'host/ReactComponentStackFrame.formal.js'),
  ],
  // tla-ts does not load Node builtin `crypto` used only for source-hash comments in codegen.
  ['crypto', path.join(__dirname, 'host/crypto.formal.js')],
  // Only Babel CLI wrapper and error code-frame formatting use @babel/core / @babel/code-frame at runtime.
  ['@babel/core', path.join(__dirname, 'host/babel-host.formal.js')],
  ['@babel/code-frame', path.join(__dirname, 'host/babel-host.formal.js')],
  // Debug pretty-printer (CJS package using Node builtins) is only used in debug print helpers.
  ['pretty-format', path.join(__dirname, 'host/pretty-format.formal.js')],
  // Config schema validation (only used for EnvironmentConfig defaults, never inside compiler passes).
  ['zod/v4', path.join(__dirname, 'host/zod-passthrough.formal.js')],
  [
    'zod-validation-error/v4',
    path.join(__dirname, 'host/zod-passthrough.formal.js'),
  ],
  [
    'react-compiler-runtime',
    path.join(outRoot, 'compiler/packages/react-compiler-runtime/src/index.js'),
  ],
]);

const PREFIX_ALIASES = [
  ['react/', path.join(outRoot, 'packages/react')],
  ['shared/', path.join(outRoot, 'packages/shared')],
  ['react-reconciler/', path.join(outRoot, 'packages/react-reconciler')],
];

function collectFiles(dir, ext, acc = []) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    if (
      IGNORED_ENTRIES.has(entry.name) ||
      entry.name.endsWith('-test.js') ||
      entry.name.endsWith('-test.ts') ||
      entry.name.endsWith('.d.ts')
    ) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, ext, acc);
    } else if (entry.isFile() && entry.name.endsWith(ext)) {
      acc.push(full);
    }
  }
  return acc;
}

function withExt(filePath, ext) {
  return filePath.endsWith(ext) ? filePath : `${filePath}${ext}`;
}

function resolveTarget(specifier, fromOutFile, defaultExt) {
  const exact = EXACT_ALIASES.get(specifier);
  if (exact) {
    return exact;
  }

  for (const [prefix, targetRoot] of PREFIX_ALIASES) {
    if (specifier.startsWith(prefix)) {
      return withExt(path.join(targetRoot, specifier.slice(prefix.length)), '.js');
    }
  }

  if (specifier.startsWith('.')) {
    const candidate = path.resolve(path.dirname(fromOutFile), specifier);
    if (candidate.endsWith('.js') || candidate.endsWith('.ts')) {
      return candidate;
    }
    const origPath = path.join(repoRoot, path.relative(outRoot, candidate));
    if (fs.existsSync(origPath) && fs.statSync(origPath).isDirectory()) {
      return path.join(candidate, `index${defaultExt}`);
    }
    return `${candidate}${defaultExt}`;
  }

  return null;
}

function rewriteImports(code, fromOutFile, defaultExt) {
  const fromDir = path.dirname(fromOutFile);
  return code.replace(
    /((?:import|export)\s+[\s\S]*?\s+from\s+)(["'])([^"']+)\2/g,
    (full, prefix, quote, specifier) => {
      const target = resolveTarget(specifier, fromOutFile, defaultExt);
      if (!target) {
        return full;
      }
      const rel = path.relative(fromDir, target).split(path.sep).join('/');
      return `${prefix}${quote}${rel.startsWith('.') ? rel : `./${rel}`}${quote}`;
    },
  );
}

export function prepareReactSources() {
  fs.rmSync(outRoot, {recursive: true, force: true});
  fs.mkdirSync(outRoot, {recursive: true});
  fs.writeFileSync(
    path.join(outRoot, 'package.json'),
    JSON.stringify({type: 'module', private: true}, null, 2) + '\n',
  );

  let reactCount = 0;
  let compilerCount = 0;
  let skipped = 0;

  for (const pkgRel of FLOW_PACKAGES) {
    for (const srcFile of collectFiles(path.join(repoRoot, pkgRel), '.js')) {
      const rel = path.relative(repoRoot, srcFile);
      if (CJS_ENTRY_SHIMS.has(rel)) {
        skipped += 1;
        continue;
      }
      const outFile = path.join(outRoot, rel);
      fs.mkdirSync(path.dirname(outFile), {recursive: true});
      try {
        const stripped = flowRemoveTypes(fs.readFileSync(srcFile, 'utf8'), {
          all: true,
        }).toString();
        fs.writeFileSync(
          outFile,
          BUILD_GLOBALS + rewriteImports(stripped, outFile, '.js'),
        );
        reactCount += 1;
      } catch {
        skipped += 1;
      }
    }
  }

  for (const pkgRel of COMPILER_PACKAGES) {
    for (const srcFile of collectFiles(path.join(repoRoot, pkgRel), '.ts')) {
      const rel = path.relative(repoRoot, srcFile).replace(/\.ts$/, '.js');
      const outFile = path.join(outRoot, rel);
      fs.mkdirSync(path.dirname(outFile), {recursive: true});
      const raw = fs.readFileSync(srcFile, 'utf8');
      const {outputText} = ts.transpileModule(raw, {
        fileName: srcFile,
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
          importsNotUsedAsValues: ts.ImportsNotUsedAsValues.Remove,
        },
      });
      fs.writeFileSync(outFile, rewriteImports(outputText, outFile, '.js'));
      compilerCount += 1;
    }
  }

  return {
    count: reactCount + compilerCount,
    reactCount,
    compilerCount,
    skipped,
    outRoot,
  };
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const {reactCount, compilerCount, skipped} = prepareReactSources();
  console.log(
    `Prepared ${reactCount} React + ${compilerCount} React Compiler modules into ${outRoot} (skipped ${skipped}).`,
  );
}
