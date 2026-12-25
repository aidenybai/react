/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The Components tab shows the fields of an object in props, also of an instance
 * of a class (inspectedElement-test.js: "should support custom objects with
 * enumerable properties and getters"). Fields of an instance with the names that DevTools uses for
 * its own notes (`name`, `type`, `size`, `readonly`, ...) are never shown: the
 * backend writes both into one object, and `hydrate` deletes those names.
 */
import {finish, settle, until} from '../../src/devtools-repro.ts';
import {search, start, waitForSelected} from '../../src/devtools-page.ts';

const {React, ReactDOMClient, container, open, waitForTree} = await start();
class User {
  name = 'Ada';
  type = 'admin';
  age = 36;
}
const Profile = () => null;
ReactDOMClient.createRoot(container).render(React.createElement(Profile, {user: new User()}));
await waitForTree('Profile');

const ui = await open();
await search(ui, 'Profile');
await waitForSelected(ui, 'Profile');
const getText = () => ui.querySelector('[class^="InspectedElement___"]')?.textContent ?? '';
await until('the panel shows the prop', () => getText().includes('User'));
ui.querySelectorAll('[class^="ExpandCollapseToggle___"]').forEach((toggle: any) => toggle.click());
await until('the instance opens', () => getText().includes('age'));
await settle();
const text = getText();
console.log(`the inspected element: ${text}`);
const fields = ['Ada', 'admin', '36'].filter(value => text.includes(value));
finish(fields.join(), 'Ada,admin,36', '36', 'user has no name and no type');
