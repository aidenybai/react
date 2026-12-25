/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The Suspense tab steps through the boundaries of a page, and a toggle hides
 * those that wait for nothing of their own. When the toggle changes the timeline,
 * the reducer is to keep the step: "Try to reconcile the new timeline with the
 * previous index" (SuspenseTreeContext.js). It looks for the old step object
 * among new ones, so it never finds it, and the timeline jumps to its end.
 */
import {check, finish, settle, until} from '../../src/devtools-repro.ts';
import {start} from '../../src/devtools-page.ts';

const {React, ReactDOMClient, container, window, open} = await start();
window.Element.prototype.getClientRects = () => [
  {x: 0, y: 0, left: 0, top: 0, right: 10, bottom: 10, width: 10, height: 10},
];
const data: Record<string, Promise<string>> = {
  First: Promise.resolve('first'),
  Third: Promise.resolve('third'),
};
const Text = ({name}: any) =>
  React.createElement('p', null, name in data ? React.use(data[name]) : name);
const App = () =>
  ['First', 'Second', 'Third'].map(name =>
    React.createElement(
      React.Suspense,
      {key: name, name, fallback: 'loading'},
      React.createElement(Text, {name}),
    ),
  );
ReactDOMClient.createRoot(container).render(React.createElement(App));
await until('the page is there', () => container.textContent === 'firstSecondthird');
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
  return `${get('SuspenseBreadcrumbsButton').textContent}, step ${value} of ${max}`;
};
await click(
  await until('the timeline is there', () =>
    get('SuspenseTimelineContainer')?.querySelector('button'),
  ),
);
const before = show();
await click(get('ToggleOn'));
const after = show();
console.log(`one step back: ${before}\nall boundaries: ${after}`);
check(before === 'First, step 1 of 2', 'the timeline is not on First');
finish(
  after,
  'First, step 1 of 3',
  'Third, step 3 of 3',
  'the toggle moves the timeline to its end',
);
