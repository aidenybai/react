/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * `memo(() => …)` has no name, and React writes "Anonymous" in its messages and in
 * DevTools. `react-refresh/babel` turns it into `memo(_c = () => …)`, which
 * names the function `_c`, so messages and DevTools show the variable of the
 * plugin. No doc or test says which name it is to have, and a component with
 * Hooks stays without a name.
 */
import {finish} from '../../src/devtools-repro.ts';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {transformSync} = require('@babel/core');
const plugin = require('react-refresh/babel');
const {memo} = require('react');

const source = "const Text = memo(() => 'text');";
const {code} = transformSync(source, {
  babelrc: false,
  configFile: false,
  plugins: [[plugin, {skipEnvCheck: true}]],
});
const getName = (text: string): string =>
  new Function('memo', '$RefreshReg$', `${text}\nreturn Text.type.name;`)(memo, () => {});
const plain = getName(source);
const transformed = getName(code);
console.log(`the name is "${plain}", and with the plugin "${transformed}"`);
finish(transformed, plain, '_c');
