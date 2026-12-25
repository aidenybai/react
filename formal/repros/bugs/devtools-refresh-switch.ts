/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * `react-refresh/babel` adds a call next to each function that uses Hooks, and
 * must leave what the module does alone. "This needs to work for nested
 * declarations too. So we need to search for a path where we can insert a
 * statement" (`ReactFreshBabelPlugin.js`). It looks for the nearest block, and
 * neither the cases of a `switch` nor a static block of a class count as one. So
 * the call lands behind the `switch`, where the function is out of scope, and
 * the module throws a ReferenceError that it doesn't throw without the plugin.
 */
import {check, finish} from '../../src/devtools-repro.ts';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {transformSync} = require('@babel/core');
const plugin = require('react-refresh/babel');
const runtime = require('react-refresh/runtime');
const {useState} = require('react');

const sources = {
  switch: `
    let Field;
    switch (kind) {
      case 'text':
        const Text = () => useState('')[0];
        Field = Text;
        break;
    }
    return Field;`,
  'static block': `
    let Field;
    class Fields {
      static {
        const Text = () => useState('')[0];
        Field = Text;
      }
    }
    return Field;`,
};

const run = (source: string, isTransformed: boolean): string => {
  const module = `function create(kind) {'use strict';${source}}`;
  const code = isTransformed
    ? transformSync(module, {
        babelrc: false,
        configFile: false,
        plugins: [[plugin, {skipEnvCheck: true}]],
      }).code
    : module;
  const create = new Function(
    'useState',
    '$RefreshSig$',
    '$RefreshReg$',
    `${code}\nreturn create;`,
  );
  try {
    const Field = create(useState, runtime.createSignatureFunctionForTransform, () => {})('text');
    return `a ${typeof Field}`;
  } catch (error) {
    return String(error);
  }
};

const results: Array<string> = [];
for (const [name, source] of Object.entries(sources)) {
  const plain = run(source, false);
  const transformed = run(source, true);
  console.log(`${name}: ${plain}, and with the plugin ${transformed}`);
  check(plain === 'a function', `${name} does not run without the plugin`);
  results.push(transformed);
}
finish(
  results.join(),
  'a function,a function',
  'ReferenceError: Text is not defined,ReferenceError: _s is not defined',
  'the plugin breaks the module',
);
