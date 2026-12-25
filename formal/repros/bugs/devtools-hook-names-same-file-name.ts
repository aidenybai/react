/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/**
 * DevTools keeps the parsed source of a file under the name that the source map has for it.
 * Vite writes the name without its folder, so `cart/index.tsx` and `menu/index.tsx` are both
 * "index.tsx". Once DevTools has named the Hooks of one, it looks for the Hooks of the other
 * in the wrong source.
 */
import {check, finish} from '../../src/devtools-repro.ts';
import {parseHookNames} from '../../src/devtools-hook-names.ts';

const files: Record<string, string> = {};
const addFile = (address: string, variable: string) => {
  const map = {
    version: 3,
    sources: ['index.tsx'],
    sourcesContent: [`const [${variable}] = useState(0);`],
    names: [],
    mappings: 'AAAA,MAAgB,UAAgB',
  };
  files[address] = `var a=useState(0);\n//# sourceMappingURL=data:application/json;base64,${btoa(
    JSON.stringify(map),
  )}`;
};
addFile('https://shop.example/cart/index.tsx', 'count');
addFile('https://shop.example/menu/index.tsx', 'shown');

const getName = async (fileName: string): Promise<string> => {
  const hook = {
    id: 0,
    isStateEditable: true,
    name: 'State',
    value: 0,
    subHooks: [],
    hookSource: {lineNumber: 1, columnNumber: 7, fileName, functionName: 'App'},
  };
  const names = await parseHookNames([hook], (address: string) => Promise.resolve(files[address]));
  return String(names.get(`${fileName}:1:7`));
};
const first = await getName('https://shop.example/cart/index.tsx');
const second = await getName('https://shop.example/menu/index.tsx');
console.log(`cart/index.tsx has "${first}", and menu/index.tsx has "${second}"`);
check(first === 'count', 'the first file has no names');
finish(second, 'shown', 'count', 'the Hook of one file has the name from another');
