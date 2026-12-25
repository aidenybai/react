// When the client renders an element whose only child is a text, hydration compares the text of the
// server's element (`textContent`) and not its nodes. If the server sent `<p><b>a</b></p>` and the
// client renders `<p>a</p>`, React keeps the <b>, now and after updates of the parent, and tells no
// error, where for other wrong nodes it does ("onRecoverableError ... when React automatically
// recovers from errors"). Undecided: react.dev only promises to recover from "some" errors, and the
// comparison is on purpose (`checkForUnmatchedText` in ReactDOMComponent.js). No issue was found.
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<!DOCTYPE html><body><div></div></body>');
const {document} = window;
Object.assign(globalThis, {window, document});
const React = (await import('react')).default;
const {hydrateRoot} = await import('react-dom/client');

const container = document.querySelector('div')!;
container.innerHTML = '<p><b>a</b></p>';
const errors: Array<unknown> = [];
hydrateRoot(container, React.createElement('p', null, 'a'), {
  onRecoverableError: (error: unknown) => errors.push(error),
});
await new Promise(resolve => setTimeout(resolve, 100));

console.log({html: container.innerHTML, errors: errors.length});
const isDifferent = container.innerHTML !== '<p>a</p>' && errors.length === 0;
console.log(isDifferent ? 'React keeps an element that the client does not have' : 'ok');
process.exit(isDifferent ? 1 : 0);
