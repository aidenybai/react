/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * `getHookNamesMappingFromAST` maps the places of a file to names of Hooks, and "a
 * sentinel value that represents a missing Hook name" (`getHookNameForLocation.js`).
 * After a declaration that has no name, such as `const {data} = useQuery()`, it
 * forgets where the next Hook ends: the effect below is called `count`, and so is
 * the rest of the file.
 *
 * Undecided because only a compiler that writes `x_react_sources` into its source
 * maps calls it, and no published package has it. This reads the source of React:
 * run `node src/source.ts devtools` first.
 */
import {check, finish} from '../../src/devtools-repro.ts';
import {createRequire} from 'node:module';
import '../../src/devtools-globals.ts';

const {parse} = createRequire(import.meta.url)('@babel/parser');
const source = '../../.source/devtools/packages/react-devtools-shared/src/hooks';
const {generateHookMap} = await import(`${source}/generateHookMap.js`);
const {getHookNameForLocation} = await import(`${source}/getHookNameForLocation.js`);

const getName = (declaration: string) => {
  const map = (generateHookMap as any)(
    parse(`${declaration}\nconst [count] = useState(0);\nuseEffect(() => {});`),
  );
  return (getHookNameForLocation as any)({line: 3, column: 0}, map);
};
const right = getName('const data = useQuery();');
const name = getName('const {data} = useQuery();');
process.stdout.write(`the effect is ${right}, and ${name} after a declaration without a name\n`);
check(right === null, 'the effect has a name');
finish(String(name), 'null', 'count');
