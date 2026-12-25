// @mutant react-reconciler/src/ReactFiberBeginWork.js :: queueHydrationError(recoverableError); => void 0;
// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: const forceSync = !disableSchedulerTimeoutInWorkLoop && didTimeout; => const forceSync = false; if (!forceSync) return performWorkOnRootViaSchedulerTask.bind(null, root);
import {flushSync, Host, hydrateRoot, React, show, world} from '../../src/commit-stable.ts';
import {isRootDehydrated} from '../../.source/commit/packages/react-reconciler/src/ReactFiberShellHydration.js';

/**
 * A root whose shell suspends while it hydrates, and `root.render` before, during and after that.
 * The server's HTML has to stay on the screen until React has something to show.
 */
type Element = 'same' | 'other' | 'nothing';

const limit = 2;
let updates = 0;
let latest: Element = 'same';
/** Whether `root.render` was called before the shell hydrated. */
let hasEarlyUpdate = false;
let hasRenderedNothing = false;
let isLoaded = false;

const listeners: Array<(value: string) => void> = [];
const resource: any = {
  status: 'pending',
  value: 'text',
  then(listener: (value: string) => void) {
    if (resource.status === 'fulfilled') listener(resource.value);
    else listeners.push(listener);
  },
};
const App = ({name}: {name: string}) =>
  React.createElement('p', {value: name}, React.createElement('i', null, React.use(resource)));
const createElement = (element: Element) =>
  element === 'nothing' ? null : React.createElement(App, {name: element});

const html = [
  Host.createServerNode('element', {type: 'p', value: 'same'}, [
    Host.createServerNode('element', {type: 'i', text: 'text'}, []),
  ]),
];
const [serverNode] = html;
const root = hydrateRoot(html, createElement('same'));

const print = (element: Element) => (element === 'nothing' ? '' : `<p ${element}><i>text</i></p>`);

// One task may yield early, which keeps the states few.
world.yields = 1;

type Update = 'other sync' | 'other transition' | 'nothing transition';

export const update = (next: Update) => {
  if (updates === limit) return;
  // As the second one it does what it does as the first one.
  if (updates === 1 && next === 'other transition') return;
  updates++;
  const element = next === 'nothing transition' ? 'nothing' : 'other';
  latest = element;
  hasRenderedNothing ||= element === 'nothing';
  hasEarlyUpdate ||= isRootDehydrated(root.fiberRoot);
  const render = () => root.render(createElement(element));
  world.event(() => (next === 'other sync' ? flushSync(render) : React.startTransition(render)));
};

/** @fair */
export const load = () => {
  if (isLoaded) return;
  isLoaded = true;
  resource.status = 'fulfilled';
  world.event(() => {
    for (const listener of listeners.splice(0)) listener(resource.value);
  });
};

/** @fair */
export const run = () => {
  world.runTask();
};

/** Hydration that yields before the first update. */
export const runUntilPaint = () => {
  if (updates === 0) world.runTask(0, 6);
};

/** @fair */
export const runTimer = () => {
  if (world.tasks.length === 0) world.runTimer();
};

const isDone = () => isLoaded && world.idle && world.timers.length === 0;

/** The screen shows the server's HTML or a whole tree of the client. */
export const showsATree = () => {
  const screen = show(root.container);
  if (isRootDehydrated(root.fiberRoot)) return screen === print('same');
  return ['same', 'other', 'nothing'].some(element => screen === print(element as Element));
};

export const endsWithTheLatest = () =>
  !isDone() || (show(root.container) === print(latest) && !isRootDehydrated(root.fiberRoot));

/**
 * Without an update React hydrates, and only tells of an update that came too early. How often it
 * tells depends on how often the render starts again, and the error can even go to another root:
 * repros/bugs/commit-hydration-error-in-other-root.ts.
 */
export const reportsEarlyUpdates = () =>
  root.errors.every(({kind}) => kind === 'recoverable') &&
  (hasEarlyUpdate || root.errors.length === 0);

/** React never throws the server's HTML away in silence. */
export const reportsLostHtml = () =>
  !isDone() ||
  hasRenderedNothing ||
  root.container.children[0] === serverNode ||
  root.errors.length > 0;

export const keepsTheServerNodes = () =>
  hasEarlyUpdate || hasRenderedNothing || root.container.children[0] === serverNode;

/**
 * The work ends, and what the app asked for last stays.
 * @eventuallyAlways
 */
export const finishes = () => isDone() && endsWithTheLatest();
