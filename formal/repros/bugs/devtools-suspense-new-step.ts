/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The Suspense tab shows the page as it was at a step of its timeline: "We suspend
 * everything after the current selection" (SuspenseTimeline.js). It does so when
 * the user moves only. A boundary that mounts later joins the timeline after the
 * selected step and stays on the page, next to an earlier one that is suspended.
 */
import {check, finish, settle, until} from '../../src/devtools-repro.ts';
import {start} from '../../src/devtools-page.ts';

const {React, ReactDOMClient, container, window, open} = await start();
window.Element.prototype.getClientRects = () => [
  {x: 0, y: 0, left: 0, top: 0, right: 10, bottom: 10, width: 10, height: 10},
];
const data: Record<string, Promise<string>> = {};
const Text = ({name}: any) => React.use((data[name] ??= Promise.resolve(name)));
const App = ({names}: any) =>
  names.map((name: string) =>
    React.createElement(
      React.Suspense,
      {key: name, name, fallback: `(${name} loads)`},
      React.createElement('p', null, React.createElement(Text, {name})),
    ),
  );
const root = ReactDOMClient.createRoot(container);
root.render(React.createElement(App, {names: ['First', 'Second']}));
await until('the page is there', () => container.textContent === 'FirstSecond');
await settle();
const ui = await open();
const click = async (element: any) => {
  for (const type of ['mousedown', 'mouseup', 'click'])
    element.dispatchEvent(new window.MouseEvent(type, {bubbles: true}));
  await settle();
};
const get = (className: string) => ui.querySelector(`[class^="${className}"]`);
const show = () => {
  const {value, max} = get('SuspenseScrubberInput');
  const boundaries = [...container.childNodes].filter(
    (node: any) => node.style?.display !== 'none',
  );
  return `step ${value} of ${max}: ${boundaries.map((node: any) => node.textContent).join(' ')}`;
};
const [back, , next] = await until('the timeline is there', () =>
  get('SuspenseTimelineContainer')?.querySelectorAll('button'),
);
await click(back);
console.log(`one step back,      ${show()}`);
root.render(React.createElement(App, {names: ['First', 'Second', 'Third']}));
await settle();
const mounted = show();
console.log(`Third mounts,       ${mounted}`);
await click(next);
console.log(`one step on,        ${show()}`);
check(show().includes('(Third loads)'), 'the timeline does not suspend Third');
finish(
  mounted,
  'step 1 of 3: First (Second loads) (Third loads)',
  'step 1 of 3: First (Second loads) Third',
  'Third comes later, but the page shows it',
);
