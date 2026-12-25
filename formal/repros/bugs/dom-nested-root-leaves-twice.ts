// The pointer goes from an element into a root that is inside this element's DOM, and then out of the
// window. https://react.dev/reference/react-dom/components/common says of `onMouseLeave`: "Fires when
// the pointer moves outside of an element", which happens once. React calls it twice: when the pointer
// goes into the root, where it is still inside the element, and when it leaves the window, without an
// `onMouseEnter` between them. `EnterLeaveEventPlugin` runs for both roots, and for the outer one it
// takes the element around the container for the one that the pointer comes from.
// Known: https://github.com/react/react/issues/7135 has the same for `onMouseEnter`.
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<!DOCTYPE html><body></body>');
const {document} = window;
Object.assign(globalThis, {window, document});
const {createElement: h} = await import('react');
const {createRoot} = await import('react-dom/client');
const {flushSync} = await import('react-dom');

const calls: Array<string> = [];
const container = document.body.appendChild(document.createElement('div'));
const outer = createRoot(container);
flushSync(() =>
  outer.render(
    h('main', {onMouseEnter: () => calls.push('enter'), onMouseLeave: () => calls.push('leave')}),
  ),
);
const main = container.querySelector('main')!;
const inner = createRoot(main.appendChild(document.createElement('div')));
flushSync(() => inner.render(h('button')));
const button = main.querySelector('button')!;

const move = (from: Element | null, to: Element | null) => {
  const fire = (node: Element | null, type: string, relatedTarget: Element | null) =>
    node?.dispatchEvent(new window.MouseEvent(type, {bubbles: true, relatedTarget}));
  fire(from, 'mouseout', to);
  fire(to, 'mouseover', from);
};
const native: Array<string> = [];
main.addEventListener('mouseout', (event: any) => {
  if (!main.contains(event.relatedTarget as Node | null)) native.push('leave');
});
move(null, main);
move(main, button);
move(button, null);

console.log({calls, native});
const isBroken = calls.join() !== 'enter,leave';
console.log(isBroken ? 'BUG: onMouseLeave was called twice for one onMouseEnter' : 'ok');
process.exit(isBroken ? 1 : 0);
