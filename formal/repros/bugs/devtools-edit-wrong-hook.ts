/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The value of a `useState` can be edited in the Components tab ("Support DevTools
 * editable values for useState and useReducer", ReactFiberReconciler.js). Both sides
 * say that "the id of stateful hooks is just the stateful hook index", but
 * react-debug-tools counts one for `useTransition`, `useSyncExternalStore` and
 * `useActionState`, which take two, two and three places in the fiber. For a state
 * after one of them, the edit goes to an internal hook of that one: the state keeps
 * its value, and with `useSyncExternalStore` the component crashes.
 */
import {finish, settle, until} from '../../src/devtools-repro.ts';
import {inspect, start} from '../../src/devtools-page.ts';

const devtools = await start();
const {React, ReactDOMClient, bridge, window, find} = devtools;
console.error = () => {};

const hooks: Record<string, () => unknown> = {
  useId: () => React.useId(),
  useTransition: () => React.useTransition(),
  useSyncExternalStore: () =>
    React.useSyncExternalStore(
      () => () => {},
      () => null,
      () => null,
    ),
  useActionState: () => React.useActionState((state: unknown) => state, null),
};

const wrong: Array<string> = [];
for (const [name, useFirst] of Object.entries(hooks)) {
  const App = () => {
    useFirst();
    const [text] = React.useState('initial');
    return text;
  };
  const errors: Array<string> = [];
  const container = window.document.createElement('div');
  const root = ReactDOMClient.createRoot(container, {
    onUncaughtError: (error: Error) => errors.push(error.message),
  });
  root.render(React.createElement(App));
  const {id} = await until('DevTools shows App', () => find('App'));
  const inspected = await inspect(devtools, id);
  const state = inspected.value.hooks.data.find((hook: any) => hook.name === 'State');
  bridge.send('overrideValueAtPath', {
    type: 'hooks',
    id,
    hookID: state.id,
    path: [],
    rendererID: 1,
    value: 'edited',
  });
  await settle();
  const shown = errors.length > 0 ? `crash: ${errors[0]}` : container.textContent;
  console.log(`state after ${name} set to "edited": ${shown}`);
  if (shown !== 'edited') wrong.push(name);
  root.unmount();
  await settle();
}
finish(
  wrong.join(),
  '',
  'useTransition,useSyncExternalStore,useActionState',
  'the edit goes to another hook',
);
