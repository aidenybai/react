/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * A component that suspends renders again when its promise settles. Until then
 * React should wait, as it does with a `Suspense` boundary in the same place.
 *
 * An `Activity` of a server page waits for its code. A transition and then a
 * click change its props before the code is there. From then on React renders
 * the content again and again, thousands of times a second, until the code
 * arrives.
 *
 * `updateDehydratedActivityComponent` tries a hydration lane once, and keeps
 * the last one in `activityState.retryLane`. Neither update can commit, as an
 * `Activity` has no fallback, so the two take turns: each finds the lane of
 * the other there and schedules its own attempt anew.
 */
const {JSDOM} = await import('jsdom' as string);
const React = (await import('react' as string)).default;
const {renderToString} = await import('react-dom/server' as string);

let isClient = false;
let renders = 0;
let load: () => void = () => {};
const code = new Promise<void>(resolve => {
  load = resolve;
});
const Content = ({count}: {count: number}) => {
  if (isClient) {
    renders++;
    React.use(code);
  }
  return React.createElement('i', null, count);
};
let set: (count: number) => void = () => {};
const App = () => {
  const [count, setCount] = React.useState(0);
  set = setCount;
  return React.createElement(React.Activity, null, React.createElement(Content, {count}));
};
const html = renderToString(React.createElement(App));

const {window} = new JSDOM(`<div id="root">${html}</div>`);
Object.assign(globalThis, {window, document: window.document});
isClient = true;
const {hydrateRoot} = await import('react-dom/client' as string);
const {flushSync} = await import('react-dom' as string);
const wait = (time: number) => new Promise(resolve => setTimeout(resolve, time));

const container = document.getElementById('root')!;
hydrateRoot(container, React.createElement(App));
await wait(100);
React.startTransition(() => set(1));
await wait(100);
flushSync(() => set(2));
await wait(100);
renders = 0;
await wait(1000);
const count = renders;
load();
await wait(100);

const isBug = count > 100 && container.textContent === '2';
console.log(
  isBug
    ? `The bug is there: ${count} renders in a second of waiting for the code`
    : `The bug is gone: ${count} renders in a second of waiting for the code`,
);
process.exit(isBug ? 1 : 0);
