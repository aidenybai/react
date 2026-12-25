/**
 * A Fragment ref adds its listeners to the children that are shown: `addEventListener` skips a
 * hidden `<Activity>`, and React takes the listeners off when one hides. A child that is added
 * while the Activity is hidden gets them anyway.
 *
 * `commitNewChildToFragmentInstances` doesn't look for a hidden parent.
 * Known: react/react#38841 (open pull request).
 */
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<div id="root"></div>');
Object.assign(globalThis, {window, document: window.document, Node: window.Node});

const React = await import('react');
const {flushSync} = await import('react-dom');
const {createRoot} = await import('react-dom/client');

let fragment: any = null;
const App = ({ids}: {ids: ReadonlyArray<string>}) =>
  React.createElement(
    React.Fragment,
    {ref: (ref: any) => (fragment = ref ?? fragment)},
    React.createElement(
      React.Activity,
      {mode: 'hidden'},
      ids.map(id => React.createElement('p', {key: id, id})),
    ),
  );
const root = createRoot(document.getElementById('root'));
const render = async (ids: ReadonlyArray<string>) => {
  flushSync(() => root.render(React.createElement(App, {ids})));
  // The hidden children render later.
  await new Promise(resolve => setTimeout(resolve, 100));
};
const heard: Array<string> = [];
await render(['before']);
fragment.addEventListener('click', (event: any) => heard.push(event.target.id));
await render(['before', 'after']);
for (const id of ['before', 'after']) document.getElementById(id)!.click();
console.log('Hidden children with the listener:', heard);
process.exit(heard.length === 0 ? 0 : 1);
