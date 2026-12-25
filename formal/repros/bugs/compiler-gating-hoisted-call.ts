/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// JavaScript hoists a function declaration, so a function may show a component that is declared below
// it. With `gating` the compiler turns the declaration into `const App = isOn() ? … : …`, unless the
// name stands above it at the top level of the module, where `Gating.ts` keeps a declaration "which can
// be hoisted by JS engines". It doesn't look into functions that run before it: here `start` runs
// first, and the module throws "Cannot access 'App' before initialization" as it loads.
// `getFunctionReferencedBeforeDeclarationAtTopLevel` of Program.ts skips a name in a function.
// The open issue 37265 of react/react and its pull requests are about lost exports, and the closed
// 36885 about the order when the name does stand at the top level.
import {createRequire} from 'node:module';
import * as babel from '@babel/core';
import {published, source, type Build} from '../../src/compiler.ts';

const require = createRequire(import.meta.url);

const text = `
  import {show} from './page';
  start();
  function start() { show(() => App({name: 'Ada'})); }
  function App({name}) { 'use memo'; return [name]; }`;

const transform = (code: string, plugins: Array<any>): string =>
  babel.transformSync(code, {babelrc: false, configFile: false, filename: 'App.js', plugins})!
    .code!;

/** Loads the module and returns what the page shows. */
const run = (build?: Build): string => {
  const options = {
    gating: {source: './gate', importSpecifierName: 'isOn'},
    compilationMode: 'annotation',
    panicThreshold: 'none',
  };
  const code = build === undefined ? text : transform(text, [[build.plugin, options]]);
  let shown = 'nothing';
  const modules: Record<string, unknown> = {
    './page': {show: (render: () => unknown) => (shown = String(render()))},
    './gate': {isOn: () => false},
    'react/compiler-runtime': {c: () => {}},
  };
  try {
    new Function(
      'require',
      'exports',
      transform(code, [require.resolve('@babel/plugin-transform-modules-commonjs')]),
    )((name: string) => modules[name], {});
    return shown;
  } catch (error) {
    return String(error);
  }
};

const expected = run();
console.log('as written:', expected);
const isWrong = [published, ...(source === undefined ? [] : [source])].map(build => {
  const own = run(build);
  console.log(`${build.name}:`, own);
  return own !== expected;
});
process.exitCode = isWrong.at(-1) ? 1 : 0;
