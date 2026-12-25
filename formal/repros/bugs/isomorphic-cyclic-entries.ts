/**
 * Props can hold any value, and `addValueToProperties` of the Performance track
 * stops at the fourth level, so an object that contains itself is fine. A list of
 * `[string, value]` pairs has no such limit. When it contains itself, an update
 * in development throws "Maximum call stack size exceeded" out of the commit, no
 * error handler of the root gets it, and the root can't render again.
 *
 * Found in packages/shared/ReactPerformanceTrackProperties.js, `ENTRIES_ARRAY`.
 */
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {JSDOM} = require('jsdom');
const {window} = new JSDOM('<div id="root"></div>');
Object.assign(globalThis, {window, document: window.document});
const React = require('react');
const {createRoot} = require('react-dom/client');

const uncaught: Array<unknown> = [];
process.on('uncaughtException', error => void uncaught.push(error));
const wait = () => new Promise(resolve => setTimeout(resolve, 50));

const Child = (_props: {data: unknown}) => {
  // Only components that take some time are on the track.
  for (const start = performance.now(); performance.now() - start < 1; );
  return React.createElement('i');
};
const update = async (data: unknown) => {
  uncaught.length = 0;
  const root = createRoot(window.document.createElement('div'));
  root.render(React.createElement(Child, {data: null}));
  await wait();
  root.render(React.createElement(Child, {data}));
  await wait();
  return uncaught.map(String);
};

const object: Record<string, unknown> = {};
object.self = object;
const entries: Array<[string, unknown]> = [];
entries.push(['self', entries]);

const errorsOfObject = await update(object);
const errorsOfEntries = await update(entries);
console.log('An object that contains itself:', errorsOfObject);
console.log('A list of entries that contains itself:', errorsOfEntries);
process.exit(errorsOfObject.length === 0 && errorsOfEntries.length > 0 ? 1 : 0);
