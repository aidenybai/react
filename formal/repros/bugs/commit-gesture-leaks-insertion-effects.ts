/**
 * While a gesture shows another state, React runs the insertion effects of the components in that
 * state for the browser's picture, and cleans them up after it. An update of the app between the two
 * leaves them behind for good: here the styles of a page that nobody has gone to.
 *
 * `scheduleUpdateOnFiber` finds a commit that waits (`root.cancelPendingCommit`, for the case that
 * the gesture ends in its new state), and calls `prepareFreshStack`. That resets the root of the
 * tree that `flushGestureMutations` is about to walk, so `recursivelyRestoreNew` finds nothing new.
 * Without the update in between the script prints no leftover.
 *
 * Only the experimental builds have gestures. No issue or pull request of react/react is about it.
 */
import {loadGestures} from '../../src/commit-gestures.ts';

/** Lets the browser call `update`, after it took the picture. */
let takePicture = () => {};
const transition = ({update}: {update: () => void}) => {
  const done = new Promise<void>(resolve => {
    takePicture = resolve;
  }).then(update);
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

const getLeftover = async (hasUpdate: boolean) => {
  document.body.innerHTML = '<main></main>';
  const styles: Array<string> = [];
  let swipe: (page: string) => void = () => {};
  let setCount: (count: number) => void = () => {};
  const Page = ({name}: {name: string}) => {
    React.useInsertionEffect(() => {
      styles.push(name);
      return () => {
        styles.splice(styles.indexOf(name), 1);
      };
    }, [name]);
    return h('p', null, name);
  };
  const Counter = () => {
    const [count, set] = React.useState(0);
    setCount = set;
    return h('b', null, count);
  };
  const App = () => {
    const [page, setPage] = React.useOptimistic('home');
    swipe = setPage;
    return [
      h(React.ViewTransition, {key: 'page'}, h(Page, {key: page, name: page})),
      h(Counter, {key: 'counter'}),
    ];
  };
  createRoot(document.querySelector('main')).render(h(App));
  await wait();
  const timeline = {currentTime: 0, animate: () => () => {}};
  const stop = React.unstable_startGestureTransition(timeline, () => swipe('next'));
  await wait();
  if (hasUpdate) setCount(1);
  await wait();
  takePicture();
  await wait();
  stop();
  await wait();
  return styles.join();
};

const without = await getLeftover(false);
const withUpdate = await getLeftover(true);
console.log(`After the gesture the page is "home", and the styles are "${without}"`);
console.log(`With an update of another component meanwhile they are "${withUpdate}"`);
process.exit(without === 'home' && withUpdate === 'home' ? 0 : 1);
