/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * "Transitions let you keep the user interface updates responsive even on slow
 * devices", and an error boundary shows its fallback when a component throws.
 *
 * While an action of `useTransition` runs, a click whose update makes some
 * component throw does nothing at all. The page shows neither the update nor
 * the error boundary until the action is done, however long that takes.
 *
 * After an error React renders again, now with all pending lanes
 * (`getLanesToRetrySynchronouslyOnError`). That has the lane of the action, in
 * which `useTransition` suspends until the action is done. Without a `Suspense`
 * boundary around it, this second render can't commit, so the root waits.
 * `recoverFromConcurrentError` then turns recovery off "so the next attempt
 * commits the error boundary", but no attempt comes before the action ends.
 */
const {JSDOM} = await import('jsdom' as string);
const {window} = new JSDOM('<div id="root"></div>');
Object.assign(globalThis, {window, document: window.document});
const React = (await import('react' as string)).default;
const {createRoot} = await import('react-dom/client' as string);

const settle = () => new Promise(resolve => setTimeout(resolve, 50));
class Boundary extends React.Component {
  state = {hasError: false};
  static getDerivedStateFromError() {
    return {hasError: true};
  }
  render() {
    return this.state.hasError ? 'an error' : this.props.children;
  }
}
const Details = ({isOpen}: {isOpen: boolean}) => {
  if (isOpen) throw new Error('Oops');
  return 'closed';
};
let open: () => void = () => {};
let save: () => void = () => {};
let finish: () => void = () => {};
const App = () => {
  const [isOpen, setIsOpen] = React.useState(false);
  const [, startTransition] = React.useTransition();
  open = () => setIsOpen(true);
  save = () =>
    startTransition(
      () =>
        new Promise<void>(resolve => {
          finish = resolve;
        }),
    );
  return React.createElement(Boundary, null, React.createElement(Details, {isOpen}));
};
const container = document.getElementById('root')!;
createRoot(container, {onCaughtError: () => {}}).render(React.createElement(App));
await settle();

save();
await settle();
open();
// Far more than React needs.
for (let count = 0; count < 20; count++) await settle();
const during = container.textContent;
finish();
await settle();
const after = container.textContent;

const isBug = during === 'closed' && after === 'an error';
console.log(
  isBug
    ? 'The bug is there: the error shows only when the action is done'
    : `The bug is gone: the page shows "${during}" while the action runs`,
);
process.exit(isBug ? 1 : 0);
