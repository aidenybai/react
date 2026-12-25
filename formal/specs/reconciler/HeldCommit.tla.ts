// @mutant react-reconciler/src/ReactFiberWorkLoop.js :: if (schedulePendingCommit !== null) { => if (false) {
/**
 * A transition to a new image waits with its commit until the image loads. The
 * old screen stays, whole, and an urgent update still shows at once.
 */
import {createRoot, dispatch, flushSync, host, React, world} from '../../src/reconciler.ts';

type Image = 'home' | 'list' | 'item';

const limit = 2;
let updates = 0;
let wanted: Image = 'home';
let asked: Array<Image> = ['home'];
let shownUrgently: Image = 'home';
let go: (image: Image) => void = () => {};
const App = () => {
  const [image, setImage] = React.useState('home' as Image);
  go = setImage;
  return [
    React.createElement('p', {key: 'p', value: image}),
    // Only images in a `ViewTransition` hold back a commit.
    React.createElement(
      React.ViewTransition,
      {key: 'v'},
      React.createElement('image', {value: image}),
    ),
  ];
};
const browser = host.browser as {loadedImages: Array<string>; waitingCommits: Array<unknown>};
browser.loadedImages.push('home');
const root = createRoot();
flushSync(() => root.render(React.createElement(App, null)));

export const goTo = (image: Image, how: 'click' | 'transition') => {
  if (updates === limit) return;
  updates++;
  wanted = image;
  if (!asked.includes(image)) asked = [...asked, image].sort();
  dispatch(how === 'click' ? 'discrete' : 'default', () =>
    how === 'transition' ? React.startTransition(() => go(image)) : go(image),
  );
  if (how === 'click') shownUrgently = image;
};

/** @fair */
export const load = (image: 'list' | 'item') => {
  if (browser.loadedImages.includes(image)) return;
  world.event(() => host.loadImage(image));
  browser.loadedImages.sort();
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = (reads: 5 | 7) => {
  world.runTask(0, reads);
};

const shown = () => root.container.children.map(({value}: any) => value as Image);

export const neverTears = () => shown()[0] === shown()[1];

/** A screen without its image comes from an urgent update only. */
export const waitsForTheImage = () =>
  browser.loadedImages.includes(shown()[0]) || shown()[0] === shownUrgently;

/** Of the commits that wait, only the newest is left. */
export const keepsOneCommit = () => browser.waitingCommits.length <= 1;

/** @alwaysEventually */
export const finishes = () =>
  world.idle && shown()[0] === wanted && browser.waitingCommits.length === 0;

/** @refines ./HeldCommit.tla */
export const refinesHeldCommit = () => ({
  asked: new Set(asked),
  wanted,
  shown: shown()[0],
  urgent: shownUrgently,
  loaded: new Set(browser.loadedImages),
  held: browser.waitingCommits.length > 0,
});
