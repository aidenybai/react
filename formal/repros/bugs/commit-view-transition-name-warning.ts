/**
 * In development React warns when two mounted `<ViewTransition>`s have the same name. It also warns
 * when they don't: a boundary changes its name and then another one takes the old name, so that
 * each name is used once at all times.
 *
 * Known: react/react#37866, with the open pull requests #37868, #37878 and #38060.
 */
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('');
Object.assign(globalThis, {window, document: window.document});

const React: any = await import('react');
const {flushSync} = await import('react-dom');
const {createRoot} = await import('react-dom/client');

const warnings: Array<string> = [];
console.error = (message: string, name: string) => {
  warnings.push(message.replace('%s', name));
};
const root = createRoot(document.createElement('div'));
const show = (names: ReadonlyArray<string>) =>
  flushSync(() =>
    root.render(
      names.map((name, key) =>
        React.createElement(React.ViewTransition, {key, name}, React.createElement('p')),
      ),
    ),
  );

show(['cover']);
show(['page']);
show(['page', 'cover']);

console.log(warnings);
process.exit(warnings.some(warning => warning.includes('with the same name')) ? 1 : 0);
