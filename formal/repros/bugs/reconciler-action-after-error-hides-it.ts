/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * useActionState: "If the action throws an error, React cancels all queued
 * actions and shows the nearest Error Boundary." In `dispatchActionState`: "An
 * earlier action errored. Subsequent actions should not run." A test of
 * ReactDOMForm-test.js: "when an action errors, subsequent actions are canceled".
 *
 * React keeps no such mark when the action is an inline function and the
 * component renders again before the error does, here because the user types.
 * `actionStateActionEffect` puts the new function in the place of the `null`
 * that says that an action failed. The next action runs, and its result
 * replaces the error, which no boundary, `onCaughtError` or log ever sees.
 */
// The packages have no types here.
const {JSDOM} = await import('jsdom' as string);
const {window} = new JSDOM('<div id="root"></div>');
Object.assign(globalThis, {window, document: window.document});
const React = await import('react' as string);
const {createRoot} = await import('react-dom/client' as string);
const {flushSync} = await import('react-dom' as string);

let submit: (payload: string) => void = () => {};
let type: (text: string) => void = () => {};
let fail: (error: Error) => void = () => {};
const errors: Array<unknown> = [];

const Form = () => {
  const [text, setText] = React.useState('');
  const [state, dispatchAction] = React.useActionState(
    (_state: string, payload: string) =>
      payload === 'first'
        ? new Promise((_resolve, reject) => {
            fail = reject;
          })
        : `saved ${payload}`,
    'nothing',
  );
  submit = dispatchAction;
  type = setText;
  return `${state} ${text}`;
};
class Boundary extends React.Component {
  state = {hasError: false};
  static getDerivedStateFromError() {
    return {hasError: true};
  }
  render() {
    const {state, props} = this as any;
    return state.hasError ? 'The boundary shows the error' : props.children;
  }
}
const container = window.document.getElementById('root');
const root = createRoot(container, {onCaughtError: (error: unknown) => errors.push(error)});
const wait = () => new Promise(resolve => setTimeout(resolve, 50));
root.render(React.createElement(Boundary, null, React.createElement(Form)));
await wait();

React.startTransition(() => submit('first'));
await wait();
fail(new Error('The server refused'));
// React knows of the error now, and will render it in its next task.
for (let count = 0; count < 5; count++) await null;
flushSync(() => type('typed'));
React.startTransition(() => submit('second'));
await wait();

const isBug = errors.length === 0;
console.log(`${isBug ? 'The bug is there' : 'The bug is gone'}: ${container.textContent}`);
process.exit(isBug ? 1 : 0);
