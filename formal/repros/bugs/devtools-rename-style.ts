/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * For React Native and react-native-web the Components tab can edit the style of a component. A
 * style can be a list, such as `[styles.box, {left: 2}]`. When the user renames an attribute that
 * is not in the last object of the list, the component gets the new one and keeps the old one:
 * `renameStyle` in `setupNativeStyleEditor.js` deletes the old name from the last object only. For
 * a style that is one object, and for host components (`{[oldName]: undefined, [newName]: value}`),
 * the old one goes away.
 */
import {check, finish, settle, until} from '../../src/devtools-repro.ts';
import {start} from '../../src/devtools-page.ts';

const {React, ReactDOMClient, container, window, bridge, find, activate, waitForTree} = await start(
  {connect: false},
);
const flatten = (style: any): object =>
  Array.isArray(style) ? Object.assign({}, ...style.map(flatten)) : style;
// react-native-web sets it like this when it loads.
window.__REACT_DEVTOOLS_GLOBAL_HOOK__.resolveRNStyle = flatten;

const One = ({style}: {style: unknown}) => JSON.stringify(flatten(style));
const Two = ({style}: {style: unknown}) => JSON.stringify(flatten(style));
const box = {top: 1};
const last = {left: 2};
ReactDOMClient.createRoot(container).render([
  React.createElement(One, {key: 1, style: {...box, ...last}}),
  ' ',
  React.createElement(Two, {key: 2, style: [box, last]}),
]);
await settle();
await activate();
await waitForTree('One\nTwo');
check(container.textContent === '{"top":1,"left":2} {"top":1,"left":2}', 'the styles are wrong');

const rename = async (name: string) => {
  const {id} = find(name);
  const before = container.textContent;
  // What the panel sends when the user renames an attribute.
  bridge.send('NativeStyleEditor_renameAttribute', {
    id,
    rendererID: 1,
    oldName: 'top',
    newName: 'bottom',
    value: 1,
  });
  await until(`${name} has another style`, () => container.textContent !== before);
  await settle();
};
await rename('One');
await rename('Two');
const [one, two] = container.textContent.split(' ');
console.log(`"top" renamed to "bottom" in an object: ${one}\nand in a list: ${two}`);
check(one === '{"left":2,"bottom":1}', 'an object has another style');
finish(two, one, '{"top":1,"left":2,"bottom":1}', 'the attribute keeps its old name too');
