// renderToString and renderToStaticMarkup for browsers give what the ones for Node do, which `Legacy`
// checks. Only the reason of an abort differs: it names the function to use in place of them.
// @mutant react-dom/src/server/ReactDOMLegacyServerBrowser.js :: false, => true,
import {check} from '../../src/World.ts';
import {isFirst} from './Law.ts';
import * as React from '../../.source/fizz-legacy/packages/react/index.js';
import * as Browser from '../../.source/fizz-legacy/packages/react-dom/src/server/ReactDOMLegacyServerBrowser.js';
import * as Node from '../../.source/fizz-legacy/packages/react-dom/src/server/ReactDOMLegacyServerNode.js';

const {createElement: h, Suspense, use}: any = React;
const never = {then: () => {}};
const Wait = () => use(never);
const Throw = () => {
  throw new Error('broken');
};

type Shape = 'text' | 'waits' | 'throws' | 'waits in the shell' | 'throws in the shell';

const element = (shape: Shape): any => {
  const content = shape.startsWith('waits') ? h(Wait) : shape.startsWith('throws') ? h(Throw) : 'b';
  const isInside = !shape.endsWith('in the shell');
  return h(
    'main',
    {title: 'x'},
    'a',
    isInside ? h(Suspense, {fallback: 'wait'}, content) : content,
  );
};

/** The HTML, or the message of the error. */
const attempt = (render: (element: any) => string, shape: Shape): string => {
  try {
    return render(element(shape));
  } catch (error: any) {
    return `threw ${error.message}`;
  }
};

export const isTheOneOfNode = (shape: Shape) => {
  if (!isFirst()) return;
  for (const name of ['renderToString', 'renderToStaticMarkup'] as const) {
    const [html, expected] = [Browser, Node].map(entry => attempt(entry[name] as any, shape));
    check(html === expected, `${name} gives ${html}, not ${expected}`);
    check(html.startsWith('threw') === shape.endsWith('in the shell'), html);
  }
};
