/**
 * A Fragment ref stands for the children that are in the document. While React renders a transition
 * it can stand for the children of the unfinished render, which are not in the document.
 *
 * The instance keeps the fiber of the last commit that touched the Fragment. A commit that leaves
 * the Fragment alone makes that fiber the alternate, which the next render works on.
 * Known: react/react#38252.
 */
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<div id="root"></div>');
Object.assign(globalThis, {window, document: window.document, Node: window.Node});

const React = await import('react');
const {flushSync} = await import('react-dom');
const {createRoot} = await import('react-dom/client');

let fragment: any = null;
let setChild: (value: number) => void = () => {};
let setIds: (ids: ReadonlyArray<string>) => void = () => {};
const Child = () => {
  setChild = React.useState(0)[1];
  return null;
};
/** Takes long enough for React to yield after it. */
const Slow = ({ids}: {ids: ReadonlyArray<string>}) => {
  const end = performance.now() + (ids.includes('new') ? 40 : 0);
  while (performance.now() < end);
  return null;
};
const App = () => {
  const [ids, set] = React.useState(['old']);
  setIds = set;
  return [
    React.createElement(
      React.Fragment,
      {key: 'fragment', ref: (ref: any) => (fragment = ref ?? fragment)},
      ids.map((id: string) => React.createElement('p', {key: id, id})),
      React.createElement(Child),
    ),
    React.createElement(Slow, {key: 'slow', ids}),
    React.createElement(Slow, {key: 'slower', ids}),
  ];
};
const read = (): ReadonlyArray<Element> => {
  const nodes: Array<Element> = [];
  window.Element.prototype.getClientRects = function (this: Element) {
    nodes.push(this);
    return [];
  };
  fragment.getClientRects();
  return nodes;
};

flushSync(() => createRoot(document.getElementById('root')).render(React.createElement(App)));
flushSync(() => setChild(1));
React.startTransition(() => setIds(['new']));
const missing = new Set<string>();
while (document.getElementById('new') === null) {
  await new Promise(resolve => setTimeout(resolve, 5));
  for (const node of read()) if (!node.isConnected) missing.add(node.id);
}
console.log('Children of the Fragment that were not in the document:', [...missing]);
process.exit(missing.size === 0 ? 0 : 1);
