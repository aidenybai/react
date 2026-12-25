/**
 * `onRecoverableError` is an option of a root, for the errors of that root. When a root gets an
 * update before it hydrates and the new tree suspends, the error is reported to the next root that
 * React renders, here one of another part of the page. The first root never hears of it.
 *
 * `updateHostRoot` puts the error into the module variable `hydrationErrors`. Nothing takes it out
 * when React abandons that render, and the first render of any root reports what is in there.
 * react/react#38621 (closed pull request) is about the same variable: one root that reports an error
 * twice.
 */
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('');
Object.assign(globalThis, {window, document: window.document});

const React = await import('react');
const {flushSync} = await import('react-dom');
const {createRoot, hydrateRoot} = await import('react-dom/client');

const heard: Array<string> = [];
const onRecoverableError = (name: string) => ({
  onRecoverableError: (error: Error) => heard.push(`${name}: ${error.message}`),
});

const forever = new Promise(() => {});
const Page = ({version}: {version: number}) => {
  React.use(forever);
  return React.createElement('p', null, version);
};
const page = document.createElement('div');
page.innerHTML = '<p>1</p>';
const pageRoot = hydrateRoot(
  page,
  React.createElement(Page, {version: 1}),
  onRecoverableError('page'),
);
flushSync(() => pageRoot.render(React.createElement(Page, {version: 2})));

const widgetRoot = createRoot(document.createElement('div'), onRecoverableError('widget'));
flushSync(() => widgetRoot.render('A widget without any hydration'));

console.log(heard);
process.exit(heard.some(message => message.startsWith('widget')) ? 1 : 0);
