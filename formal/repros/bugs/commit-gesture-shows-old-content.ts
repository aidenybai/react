/**
 * `unstable_startGestureTransition` animates between the current state and the state that the
 * gesture leads to. React builds a clone with that second state for the browser to take a picture
 * of. The clone is wrong in two cases, so the gesture shows something that the app never renders:
 *
 * 1. A text that changes keeps its old value. `ReactFiberApplyGesture.js` calls
 *    `commitTextUpdate(clone, newText, oldText)`, and the function takes the old text first.
 * 2. An element that loses its last child still has it. An element without children gets a deep
 *    clone, which copies the child that this render deletes.
 *
 * Only the experimental builds have gestures. react/react#38941, which is open, fixes the first case.
 * No issue or pull request is about the second.
 */
import {loadGestures} from '../../src/commit-gestures.ts';

/** What the page looks like when the browser takes the picture. */
let pictures: Array<string> = [];
const transition = ({update}: {update: () => void}) => {
  // The clone of the root goes next to the root, as its last sibling.
  pictures.push(document.body.lastElementChild!.innerHTML);
  const done = Promise.resolve().then(update);
  return {
    ready: done,
    updateCallbackDone: done,
    finished: new Promise(() => {}),
    skipTransition() {},
  };
};
const {React, createRoot} = await loadGestures(transition);
const h = React.createElement;
const wait = () => new Promise(resolve => setTimeout(resolve, 50));

const getPicture = async (render: (isNext: boolean) => unknown) => {
  document.body.innerHTML = '<main></main>';
  pictures = [];
  let swipe: (isNext: boolean) => void = () => {};
  const App = () => {
    const [isNext, setNext] = React.useOptimistic(false);
    swipe = setNext;
    return h(React.ViewTransition, null, render(isNext));
  };
  createRoot(document.querySelector('main')).render(h(App));
  await wait();
  const timeline = {currentTime: 0, animate: () => () => {}};
  React.unstable_startGestureTransition(timeline, () => swipe(true));
  await wait();
  return pictures.join();
};

const text = await getPicture(isNext => h('p', null, isNext ? 'new' : 'old', h('b')));
const child = await getPicture(isNext => h('p', null, isNext ? null : h('b')));
const find = (html: string) => html.replace(/ style="[^"]*"/g, '');
console.log(`The text is "new", and the gesture shows ${find(text)}`);
console.log(`The child is gone, and the gesture shows ${find(child)}`);
process.exit(find(text) === '<p>new<b></b></p>' && find(child) === '<p></p>' ? 0 : 1);
