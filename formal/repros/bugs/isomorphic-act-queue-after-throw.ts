/**
 * After a callback of `act` throws, updates outside `act` never render.
 *
 * Promised by the comments in ReactAct.js: `actQueue` is set "when we first enter an `act` scope, and
 * only unset ... once we've left the outermost `act` scope". Updates outside a scope go to the
 * scheduler, as https://react.dev/reference/react/act has it.
 *
 * What happens: `act` leaves the scope without resetting `actQueue`, so React keeps adding its tasks
 * to a queue that nobody flushes until the next `act`.
 *
 * Reported as https://github.com/react/react/issues/38031, which is open with a fix in #38048.
 */
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {JSDOM} = require('jsdom');
const {window} = new JSDOM('<div id="root"></div>');
Object.assign(globalThis, {window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true});
const React = require('react');
const {createRoot} = require('react-dom/client');

const container = window.document.getElementById('root')!;
const root = createRoot(container);
await React.act(() => {
  root.render('first');
});
try {
  await React.act(() => {
    throw new Error('A test expects this error');
  });
} catch {
  // As the test expects.
}
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = false;
root.render('second');
await new Promise(resolve => setTimeout(resolve, 200));

if (container.textContent === 'second') {
  console.log('fixed: the update after the error rendered');
} else {
  console.log(`bug: expected "second" on the screen, found "${container.textContent}"`);
  process.exitCode = 1;
}
