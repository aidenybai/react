// https://react.dev/reference/react-dom/components/common says of `onMouseEnter`: "Fires when the
// pointer moves inside an element". It isn't called when the pointer comes from a part of the page
// that hasn't hydrated yet, for example a <Suspense> boundary whose code still loads, although the
// element itself has hydrated. A hover card or a tooltip then stays closed. For the native `mouseout`
// `EnterLeaveEventPlugin` has no target, as it is blocked, so it makes no `onMouseEnter`. For the
// `mouseover` it sees that the related node belongs to React and takes the event for done.
// No issue was found for it.
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<!DOCTYPE html><body></body>', {pretendToBeVisual: true});
const {document} = window;
Object.assign(globalThis, {window, document});
const React = (await import('react')).default;
const {hydrateRoot} = await import('react-dom/client');
const h = React.createElement;

const calls: Array<string> = [];
const container = document.body.appendChild(document.createElement('div'));
container.innerHTML = '<main><!--$--><p>server</p><!--/$--><button>ready</button></main>';
const Late = React.lazy(() => new Promise<any>(() => {}));
const onMouseEnter = () => calls.push('mouse');
const onPointerEnter = () => calls.push('pointer');
hydrateRoot(
  container,
  h(
    'main',
    null,
    h(React.Suspense, null, h(Late)),
    h('button', {onMouseEnter, onPointerEnter}, 'ready'),
  ),
);
await new Promise(resolve => setTimeout(resolve, 100));

const main = container.querySelector('main')!;
const late = container.querySelector('p')!;
const button = container.querySelector('button')!;
const move = (from: Element, to: Element) => {
  calls.length = 0;
  for (const kind of ['pointer', 'mouse']) {
    const fire = (node: Element, type: string, relatedTarget: Element) =>
      node.dispatchEvent(new window.MouseEvent(type, {bubbles: true, relatedTarget}));
    fire(from, `${kind}out`, to);
    fire(to, `${kind}over`, from);
  }
  return calls.join();
};
const fromMain = move(main, button);
move(button, late);
const fromLate = move(late, button);

console.log({fromMain, fromLate});
const isBroken = fromMain === 'pointer,mouse' && fromLate === '';
console.log(isBroken ? 'BUG: onMouseEnter was not called' : 'ok');
process.exit(isBroken ? 1 : 0);
