/**
 * React keeps the DOM in the order of the keyed children. When a component moves that contains a
 * Suspense or Activity boundary which is not hydrated yet, React updates its own tree and leaves the
 * server's nodes where they are. The order in the DOM stays wrong after the boundary hydrates.
 *
 * `getHostSibling` knows `DehydratedFragment`, but `insertOrAppendPlacementNode` only moves host
 * components and texts, and a dehydrated boundary has no such child. The component has to bail out,
 * as a `memo` component does: otherwise React hydrates the boundary before the update.
 */
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('');
Object.assign(globalThis, {window, document: window.document});

const React = await import('react');
const {flushSync} = await import('react-dom');
const {hydrateRoot} = await import('react-dom/client');
const {renderToString} = await import('react-dom/server');

const run = async (isHydratedFirst: boolean) => {
  const Item = React.memo(({name}: {name: string}) =>
    React.createElement(React.Suspense, null, React.createElement('b', null, name)),
  );
  let setOrder: (order: ReadonlyArray<string>) => void = () => {};
  const App = () => {
    const [order, set] = React.useState(['a', 'b', 'c']);
    setOrder = set;
    return order.map((name: string) => React.createElement(Item, {key: name, name}));
  };
  const wait = () => new Promise(resolve => setTimeout(resolve, 200));

  const container = document.createElement('div');
  container.innerHTML = renderToString(React.createElement(App));
  flushSync(() => {
    hydrateRoot(container, React.createElement(App));
  });
  if (isHydratedFirst) await wait();
  flushSync(() => setOrder(['c', 'a', 'b']));
  await wait();
  return container.textContent;
};

const after = await run(true);
const before = await run(false);
console.log(`Moved to c, a, b after the boundaries hydrate: ${after}`);
console.log(`Moved to c, a, b before the boundaries hydrate: ${before}`);
process.exit(before === 'cab' ? 0 : 1);
