// @heap 8000
// @mutant react-dom-bindings/src/events/ReactDOMEventReplaying.js :: queuedEvent.blockedOn = null; => void 0;
// @mutant react-dom-bindings/src/events/ReactDOMEventListener.js :: attemptSynchronousHydration(fiber); => void 0;
// @mutant react-dom-bindings/src/events/plugins/EnterLeaveEventPlugin.js :: if (isOverEvent && !isReplayingEvent(nativeEvent)) { => if (isOverEvent) {
import {Deferred, h, hydrateRoot, Nodes, React, user, world} from '../../src/dom.ts';

type Boundary = 1 | 2;

const limit = 2;
let events = 0;
let handled = 0;
let lost = 0;
let pointer: 0 | Boundary = 0;
let entered = 0;
let isReady = false;
/** The pointer left it after it was hydrated and before React told that it is there. */
let hasMissed: 0 | Boundary = 0;
let problem = '';

const code = new Deferred();
const hydrated = new Set<Boundary>();
const Button = ({id}: {id: Boundary}) => {
  if (id === 2) React.use(code as any);
  React.useLayoutEffect(() => {
    hydrated.add(id);
  }, [id]);
  return h(
    'button',
    {
      onClick: () => {
        handled++;
      },
      onMouseEnter: () => {
        if (entered !== 0) problem = 'two elements are entered';
        entered = id;
      },
      onMouseLeave: () => {
        if (entered !== id && hasMissed !== id) problem = 'left an element that was not entered';
        hasMissed = 0;
        entered = 0;
      },
    },
    String(id),
  );
};
const App = () =>
  h(
    'main',
    null,
    h(React.Suspense, {fallback: 'wait'}, h(Button, {id: 1})),
    h(React.Suspense, {fallback: 'wait'}, h(Button, {id: 2})),
  );
const boundary = (id: Boundary) => `<!--$--><button>${id}</button><!--/$-->`;
const html = `<main>${boundary(1)}${boundary(2)}</main>`;
const root = hydrateRoot(html, h(App));
const main = root.container.firstChild;
const buttons = new Nodes();
[buttons[1], buttons[2]] = main.querySelectorAll('button');
const getNode = (id: 0 | Boundary) => (id === 0 ? main : buttons[id]);

export const click = (id: Boundary) => {
  if (events === limit) return;
  events++;
  const before = handled;
  world.event(() => getNode(id).click());
  if (handled === before) lost++;
  if (handled > before + 1) problem = 'a click was handled twice';
};

export const move = (to: 0 | Boundary) => {
  if (events === limit || to === pointer) return;
  // repros/bugs/dom-mouse-enter-lost-after-dehydrated.ts
  if (pointer !== 0 && !hydrated.has(pointer) && to !== 0 && hydrated.has(to)) return;
  events++;
  const from = pointer;
  pointer = to;
  hasMissed = from !== entered ? from : 0;
  world.event(() => user.move(getNode(from), getNode(to)));
};

/** @fair */
export const load = () => {
  if (isReady) return;
  isReady = true;
  world.event(() => code.resolve());
};

/** @fair */
export const work = () => {
  // Jobs of native promises run after an action, and can leave microtasks for the next one.
  if (!world.runTask()) world.runMicrotasks();
};

/** React takes the nodes that the server sent, with no error. */
export const keepsNodes = () => {
  const nodes = main.querySelectorAll('button');
  return (
    nodes[0] === buttons[1] && nodes[1] === buttons[2] && root.errors.length === 0 && problem === ''
  );
};

/** When nothing is left to do, React has told what the pointer is over. */
export const knowsThePointer = () => !world.idle || hydrated.size < 2 || entered === pointer;

/** @alwaysEventually */
export const settles = () => world.idle && hydrated.size === 2 && entered === pointer;

/** @refines ./Hydration.tla */
export const refinesHydration = () => ({
  isReady,
  hydrated: new Set<number>(hydrated),
  pointer: pointer as number,
  entered,
  handled,
  lost,
  events,
});
