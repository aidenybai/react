/**
 * A ref is detached once for each time it was attached. When a `<ViewTransition>` inside a hidden
 * `<Activity>` is removed, its ref is detached a second time.
 *
 * `commitDeletionEffectsOnFiber` checks `offscreenSubtreeWasHidden` for the refs of host components
 * and classes, and not for those of a ViewTransition.
 * Known: react/react#38572 and react/react#38598 (closed pull requests).
 */
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<div id="root"></div>');
Object.assign(globalThis, {window, document: window.document, Node: window.Node});

const React = await import('react');
const {flushSync} = await import('react-dom');
const {createRoot} = await import('react-dom/client');

const run = (Component: unknown) => {
  const calls: Array<string> = [];
  const ref = (instance: unknown) => {
    calls.push(instance === null ? 'detach' : 'attach');
  };
  const root = createRoot(document.createElement('div'));
  for (const mode of ['visible', 'hidden']) {
    flushSync(() =>
      root.render(
        React.createElement(
          React.Activity,
          {mode},
          React.createElement(Component, {ref}, React.createElement('p')),
        ),
      ),
    );
  }
  flushSync(() => root.render(null));
  return calls;
};
const div = run('div');
const viewTransition = run(React.ViewTransition);
console.log('<div>:', div);
console.log('<ViewTransition>:', viewTransition);
process.exit(viewTransition.length === 2 ? 0 : 1);
