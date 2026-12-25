// A button in a box, both with a handler and with state of their own. A click is urgent, and a move of
// the mouse isn't.
// @mutant react-dom-bindings/src/events/ReactDOMEventListener.js :: case 'click': => case 'click-':
import {act, createRoot, Dom, flushSync, h, React, world} from '../../src/dom.ts';

type Mode = 'plain' | 'flushSync' | 'stop';

const limit = 3;
let events = 0;
let value = 0;
let allowed = 0;
let commits = 0;
let last = 0;
let mode: Mode = 'plain';

const root = createRoot();
const getShown = () => {
  const [inner, outer] = [...root.container.querySelectorAll('i')];
  return Number(inner.textContent) + 2 * Number(outer.textContent);
};
const App = () => {
  const [inner, addInner] = React.useReducer((count: number) => count + 1, 0);
  const [outer, addOuter] = React.useReducer((count: number) => count + 1, 0);
  React.useLayoutEffect(() => {
    if (inner + 2 * outer === last) throw new Error('a commit for nothing');
    last = inner + 2 * outer;
    commits++;
  });
  const handleInner = (event: any) => {
    value++;
    if (mode === 'stop') event.stopPropagation();
    if (mode !== 'flushSync') {
      addInner();
      return;
    }
    flushSync(addInner);
    if (getShown() !== value) throw new Error('flushSync has not rendered');
  };
  const handleOuter = () => {
    value += 2;
    addOuter();
  };
  return h(
    'div',
    {onClick: handleOuter, onMouseMove: handleOuter},
    h('button', {onClick: handleInner, onMouseMove: handleInner}, h('i', null, inner)),
    h('i', null, outer),
  );
};
last = -1;
act(() => root.render(h(App)));
world.settle();
commits = 0;
const button = root.container.querySelector('button');

export const fire = (type: 'click' | 'mousemove', how: Mode) => {
  if (events === limit) return;
  events++;
  mode = how;
  allowed += how === 'flushSync' ? 2 : 1;
  world.event(() => button.dispatchEvent(new Dom.Event(type, {bubbles: true})));
  if (type === 'click' && getShown() !== value) throw new Error('the next click sees an old page');
};

/** @fair */
export const work = () => {
  world.runTask();
};

export const isBatched = () => commits <= allowed;

/** @alwaysEventually */
export const settles = () => world.idle && getShown() === value;

/** @refines ./Batching.tla */
export const refinesBatching = () => ({value, shown: getShown(), commits, allowed, events});
