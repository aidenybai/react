/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The updates of an async action commit together. `ReactFiberAsyncAction.js`: "All transition
 * updates that occur while the async action is still in progress are treated as part of the
 * action". `ReactFiberHooks.js`: a render that reads one of them suspends "until the action has
 * finished, so that it's batched together with future updates in the same action". The tests
 * "multiple updates in an async action scope are entangled together" say the same.
 *
 * But when the action finishes while React has yielded in the middle of the render of its lane,
 * and that render has not read an update of the action yet, React goes on with that render. It
 * leaves out the updates that the action made after its `await`. So an optimistic state reverts
 * one commit before the real state arrives, and the button flashes "not liked".
 *
 * The slow component only makes React yield. It has an action that doesn't change its state, so
 * it doesn't suspend the render.
 */
// The packages have no types here.
const {JSDOM} = await import('jsdom' as string);
const {window} = new JSDOM('<div id="root"></div>');
Object.assign(globalThis, {window, document: window.document});
const React = await import('react' as string);
const {createRoot} = await import('react-dom/client' as string);

const wait = (milliseconds: number) => new Promise(resolve => setTimeout(resolve, milliseconds));
let clearErrors = () => {};
let like = () => {};
const commits: Array<string> = [];

const Slow = () => {
  const [errors, clear] = React.useReducer(() => 0, 0);
  clearErrors = clear;
  const end = performance.now() + 20;
  while (performance.now() < end);
  return errors;
};
const Like = () => {
  const [liked, setLiked] = React.useState(false);
  const [shown, setShown] = React.useOptimistic(liked);
  like = () =>
    React.startTransition(async () => {
      setShown(true);
      clearErrors();
      await wait(5);
      React.startTransition(() => setLiked(true));
    });
  React.useLayoutEffect(() => {
    commits.push(shown ? 'liked' : 'not liked');
  });
  return null;
};

createRoot(window.document.getElementById('root')!).render(
  React.createElement(
    React.Fragment,
    null,
    React.createElement(Slow, null),
    React.createElement(Like, null),
  ),
);
await wait(100);
commits.length = 0;
like();
await wait(200);

const isBroken = commits.includes('not liked');
console.log(isBroken ? 'The bug is there:' : 'The bug is gone:', commits.join(', '));
process.exit(isBroken ? 1 : 0);
