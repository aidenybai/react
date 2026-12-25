/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * A prop can be renamed in the Components tab. When the new name is the old one
 * again, for instance because the user changed their mind before Enter, the
 * component loses the prop: `copyWithRename` writes the value under the new name
 * and then deletes the old name.
 * Known: https://github.com/react/react/pull/38501 is open.
 */
import {check, finish, settle, until} from '../../src/devtools-repro.ts';
import {search, start, waitForSelected} from '../../src/devtools-page.ts';

const {React, ReactDOMClient, container, open, window, waitForTree} = await start();
const Label = (props: object) => JSON.stringify(props);
ReactDOMClient.createRoot(container).render(React.createElement(Label, {color: 'red', size: 2}));
await waitForTree('Label');
const before = container.textContent;

const ui = await open();
await search(ui, 'Label');
await waitForSelected(ui, 'Label');
const getInput = (value: string): any =>
  [...ui.querySelectorAll('input[data-testname="EditableName"]')].find(
    (field: any) => field.value === value,
  );
const input = await until('the panel shows the prop', () => getInput('color'));
await settle();
const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!;
for (const text of ['colors', 'color']) {
  setValue.call(input, text);
  input.dispatchEvent(new window.Event('input', {bubbles: true}));
  await settle();
  check(getInput(text) === input, `the field does not take ${text}`);
}
input.dispatchEvent(new window.KeyboardEvent('keydown', {key: 'Enter', bubbles: true}));
await settle();
const after = container.textContent;
console.log(`props before: ${before}\nprops after "color" was renamed to "color": ${after}`);
finish(after, before, '{"size":2}', 'the prop is gone');
