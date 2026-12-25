/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The values of props in the Components tab take JSON5, and strings in single
 * quotes ("'foo' is not valid JSON but it is a valid string", `sanitizeForParse`
 * in `devtools/utils.js`). A string with a double quote inside single quotes is
 * valid JSON5 too, but `sanitizeForParse` replaces the outer quotes only, so
 * the parser gets `"say "hi""` and the field refuses the value.
 * Known: https://github.com/react/react/pull/38815 is open.
 */
import {check, finish, settle, until} from '../../src/devtools-repro.ts';
import {search, start, waitForSelected} from '../../src/devtools-page.ts';

const {React, ReactDOMClient, container, open, window, waitForTree} = await start();
const Label = ({text}: {text: string}) => text;
ReactDOMClient.createRoot(container).render(React.createElement(Label, {text: 'initial'}));
await waitForTree('Label');

const ui = await open();
await search(ui, 'Label');
await waitForSelected(ui, 'Label');
const input: any = await until('the panel shows the field', () =>
  ui.querySelector('input[data-testname="EditableValue"]'),
);
await settle();
const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!;
const enter = async (text: string): Promise<string> => {
  setValue.call(input, text);
  input.dispatchEvent(new window.Event('input', {bubbles: true}));
  await settle();
  input.dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
  await settle();
  return container.textContent;
};
const plain = await enter(`'say hi'`);
const quoted = await enter(`'say "hi"'`);
console.log(`'say hi' shows: ${plain}`);
console.log(`'say "hi"' shows: ${quoted}`);
check(plain === 'say hi', 'the field does not work');
finish(quoted, 'say "hi"', 'say hi', 'the value was refused');
