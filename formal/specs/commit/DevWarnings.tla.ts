// @mutant react-reconciler/src/ReactFiberDuplicateViewTransitions.js :: mountedNamedViewTransitions.delete(name); => void 0;
// @mutant react-reconciler/src/ReactStrictModeWarnings.js :: if (didWarnAboutUnsafeLifecycles.has(fiber.type)) { => if (false) {
// @mutant react-reconciler/src/ReactFiberRootScheduler.js :: const forceSync = !disableSchedulerTimeoutInWorkLoop && didTimeout; => const forceSync = false; if (!forceSync) return performWorkOnRootViaSchedulerTask.bind(null, root);
import {createRoot, flushSync, React, world} from '../../src/commit-dev.ts';

/**
 * Warnings of development builds that keep a list of what they have seen: names that two
 * `<ViewTransition>`s have at the same time, and unsafe lifecycles in Strict Mode. Each is said
 * once, and only if it is true. A boundary keeps its name while it is mounted, for the bug of
 * repros/bugs/commit-view-transition-name-warning.ts.
 */
type Name = '' | 'x' | 'y';
/** The names of the boundaries at two places, `-` for none. */
type Pair = '--' | 'x-' | '-x' | 'xx' | 'xy' | 'yx';
type Unsafe = 'none' | 'mount' | 'update' | 'both' | 'loose';

const limit = 3;
let updates = 0;
let warned: Array<string> = [];
/** What a warning is due for. */
let wanted: ReadonlySet<string> = new Set();

console.error = (message: string, detail: string) => {
  if (message.startsWith('There are two <ViewTransition')) warned = [...warned, detail];
  else if (message.startsWith('Using UNSAFE_')) warned = [...warned, ...detail.split(', ')];
  else if (!message.startsWith('The existing <ViewTransition')) warned = [...warned, message];
};

class Mounts extends React.Component {
  UNSAFE_componentWillMount() {}
  render() {
    return null;
  }
}
class Updates extends React.Component {
  UNSAFE_componentWillUpdate() {}
  render() {
    return null;
  }
}
const lifecycles: Record<Unsafe, ReadonlyArray<unknown>> = {
  none: [],
  mount: [Mounts],
  update: [Updates],
  both: [Updates, Mounts],
  loose: [Updates, Mounts],
};
const App = ({names, unsafe}: {names: ReadonlyArray<Name>; unsafe: Unsafe}) => [
  ...names.map((name, place) =>
    name === ''
      ? null
      : React.createElement(
          React.ViewTransition,
          {key: `${place}${name}`, name},
          React.createElement('p'),
        ),
  ),
  React.createElement(
    unsafe === 'loose' ? React.Fragment : React.StrictMode,
    {key: 'unsafe'},
    lifecycles[unsafe].map((type, key) => React.createElement(type, {key})),
  ),
];
const root = createRoot();

let shown: {names: ReadonlyArray<Name>; unsafe: Unsafe} = {names: [], unsafe: 'none'};
const show = (next: typeof shown) => {
  if (updates === limit || !world.idle) return;
  updates++;
  shown = next;
  const {names, unsafe} = next;
  const [first, second] = names;
  const isTwice = Boolean(first) && first === second;
  wanted = new Set([
    ...wanted,
    ...(isTwice ? [JSON.stringify(first)] : []),
    ...(unsafe === 'mount' || unsafe === 'both' ? ['Mounts'] : []),
    ...(unsafe === 'update' || unsafe === 'both' ? ['Updates'] : []),
  ]);
  const element = React.createElement(App, next);
  world.event(() => React.startTransition(() => root.render(element)));
};

export const showNames = (pair: Pair) =>
  show({...shown, names: [...pair].map(name => (name === '-' ? '' : (name as Name)))});
export const showLifecycles = (unsafe: Unsafe) => show({...shown, unsafe});

/** @fair */
export const run = () => {
  world.runTask();
};

export const warnsOnce = () =>
  new Set(warned).size === warned.length &&
  (!world.idle || warned.length === wanted.size) &&
  warned.every(name => wanted.has(name));

/**
 * The work ends, and what the app asked for last stays.
 * @eventuallyAlways
 */
export const finishes = () => world.idle && warnsOnce();
