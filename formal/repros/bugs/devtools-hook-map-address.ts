/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * To name Hooks after their variables, DevTools loads the source map that the comment of
 * a script names. "Resolve paths relative to the location of the file name"
 * (`loadSourceAndMetadata.js`) leaves out addresses that start with a slash, which many
 * bundlers write: it asks for `/static/app.js.map` at the host of DevTools, for the
 * extension at `chrome-extension://`, and not at the host of the script. The map isn't
 * there, and the Hook gets its name from the compiled code. `symbolicateSource.js`
 * resolves the same comment with `new URL(address, script)`.
 */
import {check, finish} from '../../src/devtools-repro.ts';
import {parseHookNames} from '../../src/devtools-hook-names.ts';

const map = JSON.stringify({
  version: 3,
  sources: ['app.tsx'],
  sourcesContent: ['const [count, setCount] = useState(0);\n'],
  names: [],
  // Column 6 of the compiled line comes from column 26 of the source.
  mappings: 'AAAA,MAA0B',
});
const files: Record<string, string> = {
  'https://shop.example/static/app.js.map': map,
  'https://shop.example/static/other.js.map': map,
};
/** `fetch` as a page at another host has it. */
const requests: Array<string> = [];
globalThis.fetch = ((address: string) => {
  const url = new URL(address, 'https://devtools.example/').href;
  requests.push(url);
  const text = files[url];
  return Promise.resolve({ok: text !== undefined, text: () => Promise.resolve(text)});
}) as any;

const getName = async (script: string, address: string): Promise<string | undefined> => {
  const code = `var a=useState(0);\n//# sourceMappingURL=${address}`;
  const hook = {
    id: 0,
    isStateEditable: true,
    name: 'State',
    value: 0,
    subHooks: [],
    hookSource: {lineNumber: 1, columnNumber: 7, fileName: script, functionName: 'App'},
  };
  const names = await parseHookNames([hook], () => Promise.resolve(code));
  return names.get(`${script}:1:7`);
};
const complete = await getName(
  'https://shop.example/static/other.js',
  'https://shop.example/static/other.js.map',
);
const absolute = await getName('https://shop.example/static/app.js', '/static/app.js.map');
console.log(`DevTools loads ${requests.join(' and ')}`);
console.log(`the Hook is "${complete}" with a complete address, and "${absolute}" without a host`);
check(complete === 'count', 'the source map does not work');
finish(String(absolute), 'count', 'a', 'the source map is looked for at another host');
