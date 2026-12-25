// @mutant react-reconciler/src/ReactFiberBeginWork.js :: queueHydrationError(recoverableError); => void 0;
import {flushSync, Host, hydrateRoot, React, show, world} from '../../src/commit-stable.ts';
import {isRootDehydrated} from '../../.source/commit/packages/react-reconciler/src/ReactFiberShellHydration.js';

/**
 * A shell with two components that suspend, next to each other or one inside the other, whose data
 * arrives in any order, and an update at any time. Nothing of the shell may show before all of it.
 */
type Name = 'first' | 'second';

const createResource = () => {
  const listeners: Array<() => void> = [];
  const resource: any = {
    status: 'pending',
    value: 'text',
    then(listener: () => void) {
      listeners.push(listener);
    },
  };
  return {resource, listeners};
};
const resources = {first: createResource(), second: createResource()};
const Part = ({name, children}: {name: Name; children?: unknown}) => {
  const text = React.use(resources[name].resource);
  return React.createElement('i', {value: name}, ...(children ? [text, children] : [text]));
};
const App = ({look, isNested}: {look: string; isNested: boolean}) => {
  const second = React.createElement(Part, {key: 2, name: 'second'});
  return React.createElement(
    'p',
    {value: look},
    React.createElement(Part, {key: 1, name: 'first'}, isNested ? second : null),
    isNested ? null : second,
  );
};
const print = (look: string, isNested: boolean) =>
  isNested
    ? `<p ${look}><i first>[text]<i second>text</i></i></p>`
    : `<p ${look}><i first>text</i><i second>text</i></p>`;

let root: any = null;
let serverNode: unknown = null;
let isInside = false;
let latest = 'same';
let hasEarlyUpdate = false;

const {createServerNode} = Host;
export const hydrate = (isNested: boolean) => {
  if (root !== null) return;
  isInside = isNested;
  const text = createServerNode('text', {text: 'text'}, []);
  const second = createServerNode('element', {type: 'i', value: 'second', text: 'text'}, []);
  const first = createServerNode(
    'element',
    {type: 'i', value: 'first', text: isNested ? null : 'text'},
    isNested ? [text, second] : [],
  );
  const html = createServerNode(
    'element',
    {type: 'p', value: 'same'},
    isNested ? [first] : [first, second],
  );
  serverNode = html;
  world.event(() => {
    root = hydrateRoot([html], React.createElement(App, {look: 'same', isNested}));
  });
};

/** ShellHydration has transitions too. */
export const update = () => {
  if (root === null || latest !== 'same') return;
  latest = 'other';
  hasEarlyUpdate = isRootDehydrated(root.fiberRoot);
  const element = React.createElement(App, {look: 'other', isNested: isInside});
  world.event(() => flushSync(() => root.render(element)));
};

/** @fair */
export const load = (name: Name) => {
  const {resource, listeners} = resources[name];
  if (resource.status === 'fulfilled') return;
  resource.status = 'fulfilled';
  world.event(() => {
    for (const listener of listeners.splice(0)) listener();
  });
};

/** @fair */
export const run = () => {
  world.runTask();
};

/** @fair */
export const runTimer = () => {
  if (world.tasks.length === 0) world.runTimer();
};

/** The HTML of the server stays until the client has all of the shell. */
export const showsATree = () => {
  if (root === null) return true;
  const screen = show(root.container);
  const isComplete = Object.values(resources).every(
    ({resource}) => resource.status === 'fulfilled',
  );
  if (isRootDehydrated(root.fiberRoot)) return screen === print('same', isInside);
  return isComplete && ['same', 'other'].some(look => screen === print(look, isInside));
};

export const keepsTheServerNodes = () =>
  root === null || hasEarlyUpdate || root.container.children[0] === serverNode;

/** React throws the server's HTML away with an error only, and reports none without a reason. */
export const reportsLostHtml = () =>
  root === null ||
  (hasEarlyUpdate
    ? root.container.children[0] === serverNode || root.errors.length > 0
    : root.errors.length === 0);

/** @eventuallyAlways */
export const finishes = () =>
  root === null ||
  (world.idle &&
    world.timers.length === 0 &&
    !isRootDehydrated(root.fiberRoot) &&
    show(root.container) === print(latest, isInside));
