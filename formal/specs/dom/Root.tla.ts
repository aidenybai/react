// Two containers, each with a root over time. The second one shows that they don't mix.
// @mutant react-dom/src/client/ReactDOMRoot.js :: flushSyncWork(); => void 0;
// @mutant react-dom/src/client/ReactDOMRoot.js :: this._internalRoot = null; => void 0;
// @mutant react-dom-bindings/src/events/DOMPluginEventSystem.js :: (rootContainerElement       )[listeningMarker] = true; => void 0;
import {createRoot, document, flushSync, h, React, world} from '../../src/dom.ts';

type Content = 1 | 2;

const limit = 3;
let calls = 0;
let isMounted = true;
let wanted = 0;
let clicks = 0;
let taps = 0;
/** How many effects of components run and weren't cleaned up. */
let effects = 0;

const Page = ({content}: {content: Content}) => {
  React.useEffect(() => {
    effects++;
    return () => {
      effects--;
    };
  }, []);
  return content === 1
    ? h('p', {onClick: () => clicks++}, '1')
    : ['2', h('b', {key: 'b', onClick: () => clicks++})];
};
const container = document.body.appendChild(document.createElement('div'));
let root = createRoot(container);
const other = createRoot();
world.event(() => flushSync(() => other.render(h('i', {onClick: () => clicks++}, 'other'))));
world.settle();

const isCallable = (needsRoot: boolean) => calls < limit && isMounted === needsRoot;

export const render = (content: Content, isNow: boolean) => {
  if (!isCallable(true)) return;
  calls++;
  wanted = content;
  const run = () => root.render(h(Page, {content}));
  // Not in an event, as `flushSync` must be enough.
  if (isNow) flushSync(run);
  else run();
  if (isNow && getShown() !== content) throw new Error('flushSync has not rendered');
  world.runMicrotasks();
};

export const unmount = () => {
  if (!isCallable(true)) return;
  calls++;
  isMounted = false;
  wanted = 0;
  root.unmount();
  if (container.firstChild !== null) throw new Error('unmount left nodes');
  world.runMicrotasks();
  let hasThrown = false;
  try {
    root.render('late');
  } catch {
    hasThrown = true;
  }
  if (!hasThrown) throw new Error('an unmounted root takes a render');
  root.unmount();
};

export const create = () => {
  if (!isCallable(false)) return;
  calls++;
  isMounted = true;
  root = createRoot(container);
};

/** @fair */
export const work = () => {
  world.runTask();
};

const getShown = () => Number(container.textContent);

/** Each click has one handler, also when the container has had many roots. */
export const clickOnce = () => {
  if (taps === 1) return;
  taps++;
  const node = container.querySelector('p, b');
  const before = clicks;
  world.event(() => (node ?? container).click());
  if (clicks - before !== (node === null ? 0 : 1)) throw new Error('not one call');
};

export const keepsTheOther = () => other.container.textContent === 'other';

/** @alwaysEventually */
export const settles = () =>
  world.idle && getShown() === wanted && effects === (wanted === 0 ? 0 : 1);

/** @refines ./Root.tla */
export const refinesRoot = () => ({isMounted, wanted, shown: getShown(), calls});
