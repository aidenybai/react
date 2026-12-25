/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * DevTools names each Hook of a component after the variable that has its value,
 * also when that variable is taken apart later: `const state = useState(0)` and
 * then `const [count] = state` (parseHookNames-test.js: "should parse names for
 * code using hooks indirectly"). `astUtils.js` looks for uses of `state` in the
 * whole file, not in the component. When two components of a file have such a
 * variable of the same name, one gets the name of the other.
 */
import {check, finish} from '../../src/devtools-repro.ts';
import {parseHookNames} from '../../src/devtools-hook-names.ts';

const counter = `function Counter() {
  const state = useState(0);
  return state[0];
}
`;
const menu = `function Menu() {
  const state = useState(false);
  const [isOpen] = state;
  return isOpen;
}
`;
/** The name of the Hook in Counter, on the second line of the file. */
const getName = async (source: string, fileName: string): Promise<string | undefined> => {
  const hook = {
    id: 0,
    isStateEditable: true,
    name: 'State',
    value: 0,
    subHooks: [],
    hookSource: {lineNumber: 2, columnNumber: 17, fileName, functionName: 'Counter'},
  };
  const names = await parseHookNames([hook], () => Promise.resolve(source));
  return names.get(`${fileName}:2:17`);
};
const alone = await getName(counter, 'https://example.com/counter.js');
const together = await getName(counter + menu, 'https://example.com/both.js');
console.log(`the Hook of Counter is "${alone}", and next to Menu it is "${together}"`);
check(alone === 'state', 'the Hook has no name');
finish(String(together), 'state', 'isOpen', 'it has the name of a variable in Menu');
