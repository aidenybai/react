// https://react.dev/reference/react-dom/components/link says of a stylesheet with `precedence`: "The
// component that renders <link> will suspend while the stylesheet is loading." After
// `ReactDOM.preinit(href, {as: 'style'})`, which should only make the stylesheet come earlier, React
// shows the component before anything has loaded, so its content is unstyled at first. After
// `ReactDOM.preload` it waits. `preinitStyle` marks the stylesheet as inserted and follows whether it
// loads, but `mayResourceSuspendCommit` returns false for each that is inserted.
// For one that the server's script inserted React does wait (ReactDOMFloat-test.js, "will assume wait
// for loading stylesheets to load before continuing"). No issue was found.
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<!DOCTYPE html><body></body>', {pretendToBeVisual: true});
const {document} = window;
Object.assign(globalThis, {window, document});
const React = (await import('react')).default;
const {createRoot} = await import('react-dom/client');
const ReactDOM = (await import('react-dom')).default;
const h = React.createElement;

/** What a transition shows while the stylesheet still loads. */
const run = async (prepare: 'preload' | 'preinit') => {
  const href = `/${prepare}.css`;
  const container = document.body.appendChild(document.createElement('div'));
  const root = createRoot(container);
  ReactDOM.flushSync(() => root.render('old'));
  if (prepare === 'preload') ReactDOM.preload(href, {as: 'style'});
  else ReactDOM.preinit(href, {as: 'style', precedence: 'default'});
  const link = h('link', {rel: 'stylesheet', href, precedence: 'default'});
  React.startTransition(() => root.render(h('main', null, link, 'new')));
  await new Promise(resolve => setTimeout(resolve, 100));
  return container.textContent;
};
const preload = await run('preload');
const preinit = await run('preinit');

console.log({preload, preinit});
const isBroken = preload === 'old' && preinit === 'new';
console.log(isBroken ? 'BUG: preinit makes React show content before its stylesheet' : 'ok');
process.exit(isBroken ? 1 : 0);
