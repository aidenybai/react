/**
 * `hydrateRoot` promises that a tree that doesn't match the server is rendered again on the client,
 * from the nearest Suspense boundary, with a call to `onRecoverableError`. When the client has an
 * `<Activity>` where the server has something else, React tries to hydrate the same boundary again
 * and again: it never shows the client tree and never reports an error.
 *
 * `updateActivityComponent` pushes the Activity as the suspense handler before it claims the server
 * node. When the claim throws, `memoizedState` is still null, so `unwindWork` doesn't pop it, and
 * the Activity instead of the Suspense boundary above it is told to render on the client.
 *
 * The same cause is behind react/react#38490 (open), where hydration overtakes the HTML parser.
 */
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('');
Object.assign(globalThis, {window, document: window.document});
console.error = () => {};

const React = await import('react');
const {hydrateRoot} = await import('react-dom/client');
const {renderToString} = await import('react-dom/server');

const App = ({children}: {children?: unknown}) =>
  React.createElement(React.Suspense, {fallback: 'fallback'}, children);

const hydrate = async (content: unknown) => {
  const container = document.createElement('div');
  container.innerHTML = renderToString(
    React.createElement(App, null, React.createElement('p', null, 'server')),
  );
  let errors = 0;
  hydrateRoot(container, React.createElement(App, null, content), {
    onRecoverableError: () => errors++,
  });
  await new Promise(resolve => setTimeout(resolve, 300));
  return {text: container.textContent, errors};
};

const fragment = await hydrate(React.createElement(React.Fragment, null, 'client'));
console.log('A text instead of the <p>:', fragment);
const activity = await hydrate(React.createElement(React.Activity, null, 'client'));
console.log('An <Activity> instead of the <p>:', activity);
process.exit(activity.text === 'client' && activity.errors === 1 ? 0 : 1);
