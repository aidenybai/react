// `errorInfo.componentStack` names the parents of the component that threw. On the server it leaves out an
// `<Activity>` and a component of `memo(forwardRef(...))`, and the client names both.
// `describeComponentStackByType` has no case for the first, and takes the second for a function. No doc
// says which names the stack of a server has.
import {Activity, createElement as h, forwardRef, memo} from 'react';
import {renderToPipeableStream} from 'react-dom/server';
import {JSDOM} from 'jsdom';

const Bad = () => {
  throw new Error('bad');
};
const Button = memo(
  forwardRef(function Button({children}: {children?: any}, _: any) {
    return children;
  }),
);
const page = h(Activity, null, h(Button, null, h(Bad)));
const read = (stack: string) => [...stack.matchAll(/at (\w+)/g)].map(match => match[1]).join(', ');

const server = await new Promise<string>(resolve => {
  renderToPipeableStream(page, {
    onError: (_: unknown, info: {componentStack: string}) => resolve(read(info.componentStack)),
    onShellError: () => {},
  });
});

const {window} = new JSDOM('<main></main>');
Object.assign(globalThis, {window, document: window.document});
const {createRoot} = await import('react-dom/client');
const client = await new Promise<string>(resolve => {
  createRoot(window.document.querySelector('main')!, {
    onUncaughtError: (_: unknown, info: {componentStack?: string}) =>
      resolve(read(info.componentStack!)),
  }).render(page);
});
console.log(`the server: ${server}`);
console.log(`the client: ${client}`);
process.exit(server === client ? 0 : 1);
