// What `dispatchEvent` of a fragment ref calls, after https://react.dev/reference/react/Fragment: "Added
// event listeners are called, and the event can bubble to the Fragment's DOM parent", and what it
// returns. For all sets of 3 listeners, and four kinds of events that bubble or not. An element
// in place of the fragment would call the same. Left out: a listener that goes during the event
// (known: https://github.com/react/react/issues/37600).
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: parentHostInstance.removeChild(temp); => void 0;
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: !event.bubbles => false
import {getProblem, law} from '../../src/dom-laws.ts';
import {createRoot, flushSync, h, React, world} from '../../src/dom.ts';

const listeners = ['on', 'capture', 'once'] as const;
type Listener = (typeof listeners)[number];
const options = {on: undefined, capture: true, once: {once: true}} as const;
const booleans = [false, true];
/** Whether it has children, whether the event is cancelable, and who calls `preventDefault`. */
const kinds = [
  [false, true, ''],
  [true, true, 'on'],
  [false, true, 'React'],
  [true, false, 'on'],
] as const;

const checks = (
  added: ReadonlyArray<Listener>,
  hasChildren: boolean,
  bubbles: boolean,
  cancelable: boolean,
  preventer: string,
) => {
  const calls: Array<string> = [];
  const listen = (name: string) => (event: any) => {
    calls.push(name);
    if (name === preventer) event.preventDefault();
  };
  const fragment: {current: any} = {current: null};
  const root = createRoot();
  flushSync(() =>
    root.render(
      h(
        'main',
        {onClickCapture: listen('React capture'), onClick: listen('React')},
        h('i'),
        h(
          React.Fragment,
          {ref: fragment},
          hasChildren ? [h('b', {key: 1}), h('b', {key: 2})] : null,
        ),
        h('i'),
      ),
    ),
  );
  world.settle();
  const main = root.container.firstChild;
  main.addEventListener('click', listen('parent'));
  main.addEventListener('click', listen('parent capture'), true);
  // The siblings and children don't hear of it: the event is of the fragment.
  for (const node of main.childNodes) node.addEventListener('click', listen('child'));
  for (const name of added) fragment.current.addEventListener('click', listen(name), options[name]);
  const nodes = [...main.childNodes];

  for (const time of [1, 2]) {
    calls.length = 0;
    const has = (name: Listener) => added.includes(name) && (name !== 'once' || time === 1);
    const expected = [
      'React capture',
      'parent capture',
      ...(['capture', 'on', 'once'] as const).filter(has),
      ...(bubbles ? ['parent', 'React'] : []),
    ];
    const isPrevented = cancelable && expected.includes(preventer);
    const event = new Event('click', {bubbles, cancelable});
    let result: boolean | undefined;
    world.event(() => {
      result = fragment.current.dispatchEvent(event);
    });
    world.settle();
    const fail = (what: string) => {
      const when = `${added} ${hasChildren} ${bubbles} ${cancelable} ${preventer}`;
      throw new Error(`dispatch ${time} with ${when}: ${what}`);
    };
    if (calls.join() !== expected.join()) fail(`called ${calls}, not ${expected}`);
    if (result !== !isPrevented) fail(`returned ${result}`);
    if (main.childNodes.length !== nodes.length || nodes.some((n, i) => n !== main.childNodes[i]))
      fail('left a node');
  }
  root.unmount();
  world.settle();
};

export const callsLikeAnElement = () =>
  law(() => {
    for (let set = 0; set < 8; set++)
      for (const bubbles of booleans)
        for (const [hasChildren, cancelable, preventer] of kinds)
          checks(
            listeners.filter((_, index) => (set & (1 << index)) !== 0),
            hasChildren,
            bubbles,
            cancelable,
            preventer,
          );
  });
export const holds = () => getProblem() === '';
