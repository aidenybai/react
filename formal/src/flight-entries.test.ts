/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The packages for the other bundlers have copies of the entries for webpack.
 * `specs/flight/Platform*.tla.ts` run those of webpack. This test says which copies
 * are the same code, apart from the name of the bundler: `node --test src/flight-entries.test.ts`.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
import generator from '@babel/generator';
import {parse} from '@babel/parser';

const copies = {
  turbopack: [
    'server/ReactFlightDOMServerNode',
    'server/ReactFlightDOMServerEdge',
    'server/ReactFlightDOMServerBrowser',
    'client/ReactFlightDOMClientEdge',
    'client/ReactFlightDOMClientBrowser',
  ],
  unbundled: [
    'server/ReactFlightDOMServerNode',
    'client/ReactFlightDOMClientNode',
    'client/ReactFlightDOMClientEdge',
  ],
};

const read = (bundler: string, file: string): string =>
  readFileSync(
    new URL(`../../packages/react-server-dom-${bundler}/src/${file}.js`, import.meta.url),
    'utf8',
  )
    .replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '')
    .replace(/^(import|export) [^;]*? from '[^']*';$|^export \{[^}]*\};$/gm, '')
    .replace(/webpack|turbopack|unbundled/gi, 'bundler')
    // `specs/flight/Tee.tla.ts` runs the experimental `attachTee`.
    .replace(/if \(options && options\.tee\) \{\s*attachTee\(request, options\.tee\);\s*\}/g, '')
    .replace(/tee\?: FlightTee,/g, '')
    .replace(/\s+/g, ' ');

for (const [bundler, files] of Object.entries(copies))
  for (const file of files)
    test(`${file} for ${bundler} is the one for webpack`, () => {
      const text = read(bundler, file);
      assert.ok(text.length > 1000);
      assert.equal(text, read('webpack', file));
    });

const removeTypes = (file: string) => {
  const flowRemoveTypes = createRequire(import.meta.url)('flow-remove-types');
  const text = flowRemoveTypes(readFileSync(new URL(file, import.meta.url), 'utf8'), {all: true});
  return parse(text.toString(), {sourceType: 'module'});
};
const print = (node: any): string =>
  ((generator as any).default ?? generator)(node, {comments: false, compact: true}).code;
const normalize = (file: string): string => print(removeTypes(file));

for (const [bundler, name] of [
  ['esm', 'ReactFlightClientConfigBundlerESM'],
  ['unbundled', 'ReactFlightClientConfigBundlerNode'],
])
  test(`host/${name}.js only differs in \`import()\``, () => {
    const text = normalize(`../../packages/react-server-dom-${bundler}/src/client/${name}.js`);
    assert.equal(text.split('import(').length, 2);
    assert.equal(
      text
        .replace('import(', 'globalThis.importModule(')
        .replace('../shared/', `react-server-dom-${bundler}/src/shared/`),
      normalize(`../host/${name}.js`),
    );
  });

/** The entries of Parcel and ESM differ, but not in these functions. */
const sameFunctions = [
  ['parcel', 'server/ReactFlightDOMServerNode', 'decodeReply'],
  ['parcel', 'server/ReactFlightDOMServerNode', 'decodeReplyFromBusboy'],
  ['parcel', 'server/ReactFlightDOMServerNode', 'decodeReplyFromAsyncIterable'],
  ['parcel', 'server/ReactFlightDOMServerEdge', 'decodeReply'],
  ['parcel', 'server/ReactFlightDOMServerBrowser', 'decodeReply'],
  ['esm', 'server/ReactFlightDOMServerNode', 'decodeReply'],
  ['esm', 'server/ReactFlightDOMServerNode', 'decodeReplyFromBusboy'],
  ['esm', 'server/ReactFlightDOMServerNode', 'renderToPipeableStream'],
];
const readFunction = (bundler: string, file: string, name: string): string => {
  const {program} = removeTypes(`../../packages/react-server-dom-${bundler}/src/${file}.js`);
  const found = program.body
    .map((node: any) => node.declaration ?? node)
    .find((node: any) => node.type === 'FunctionDeclaration' && node.id.name === name);
  assert.ok(found);
  // What finds the modules: Parcel's is registered once, and the others get theirs as an argument.
  return print(found).replace(/,?(serverManifest|webpackMap|moduleBasePath)/g, '');
};
for (const [bundler, file, name] of sameFunctions)
  test(`${name} of ${file} for ${bundler} is the one for webpack`, () => {
    const text = readFunction(bundler, file, name);
    assert.ok(text.length > 200);
    assert.equal(text, readFunction('webpack', file, name));
  });
