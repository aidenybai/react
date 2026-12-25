// @mutant react-reconciler/src/ReactProfilerTimer.js :: fiber.selfBaseDuration = elapsedTime; => void 0;
import {createRoot, flushSync, React, world} from '../../src/commit-profile.ts';

/**
 * What `<Profiler>` tells about a tree with another Profiler in it. Only the components and their
 * effects take time: `a`, `b` and `c` count the units, tens and hundreds of the clock, so a number
 * shows what React has counted. `c` is in the inner Profiler.
 */
type Name = 'a' | 'b' | 'c';
type Ids = 'outer' | 'inner';

const names: ReadonlyArray<Name> = ['a', 'b', 'c'];
const units = {a: 1, b: 10, c: 100};
const limit = 2;
let updates = 0;
let waits = 0;
let problem = '';
/** The components that rendered in the current commit, with the time that each took. */
let rendered: Partial<Record<Name, number>> = {};
let passive: Partial<Record<Name, number>> = {};
/** The time of the last render of each component that is on the screen. */
let latest: Record<Name, number> = {a: 0, b: 0, c: 0};
let commitTime = 0;
let isNested = false;
let isNextNested = false;
let isMount = true;
const setters: Partial<Record<Name, (update: (count: number) => number) => void>> = {};

const expect = (what: string, got: unknown, wanted: unknown) => {
  if (got !== wanted) problem = `${what} is ${got}, not ${wanted}`;
};
const sum = (times: Partial<Record<Name, number>>, id: Ids) =>
  names.reduce(
    (total, name) => (id === 'outer' || name === 'c' ? total + (times[name] ?? 0) : total),
    0,
  );

const Component = ({name, children}: {name: Name; children?: unknown}) => {
  const [count, setCount] = React.useState(1);
  setters[name] = setCount;
  world.advance(count * units[name]);
  React.useLayoutEffect(() => {
    if (Object.keys(rendered).length === 0) {
      commitTime = world.now;
      isNested = isNextNested;
      isNextNested = false;
    }
    rendered[name] = latest[name] = count * units[name];
    // The effect takes as long as the render.
    world.advance(count * units[name]);
    // An update from a layout effect is a nested one.
    if (name === 'a' && count === 3) {
      isNextNested = true;
      setters.c!(value => value + 1);
    }
  });
  React.useEffect(() => {
    passive[name] = count * units[name];
    world.advance(count * units[name]);
  });
  return children ?? null;
};
const Profiler = ({id, children}: {id: Ids; children: unknown}) =>
  React.createElement(
    React.Profiler,
    {
      id,
      onRender: (
        name: Ids,
        phase: string,
        actualDuration: number,
        baseDuration: number,
        startTime: number,
        time: number,
      ) => {
        expect('The id', name, id);
        expect(
          `The phase of ${id}`,
          phase,
          isMount ? 'mount' : isNested ? 'nested-update' : 'update',
        );
        expect(`actualDuration of ${id}`, actualDuration, sum(rendered, id));
        expect(`baseDuration of ${id}`, baseDuration, sum(latest, id));
        expect(`commitTime of ${id}`, time, commitTime);
        if (startTime + actualDuration > time) problem = `${id} started at ${startTime}`;
      },
      onCommit: (_name: Ids, _phase: string, duration: number, time: number) => {
        expect(`The layout effects of ${id}`, duration, sum(rendered, id));
        expect(`commitTime of ${id}`, time, commitTime);
        if (id === 'outer') rendered = {};
      },
      onPostCommit: (_name: Ids, _phase: string, duration: number, time: number) => {
        expect(`The passive effects of ${id}`, duration, sum(passive, id));
        expect(`commitTime of ${id}`, time, commitTime);
        if (id === 'outer') passive = {};
      },
    },
    children,
  );
const App = () =>
  React.createElement(
    Profiler,
    {id: 'outer'},
    React.createElement(
      Component,
      {name: 'a'},
      React.createElement(Component, {name: 'b'}),
      React.createElement(Profiler, {id: 'inner'}, React.createElement(Component, {name: 'c'})),
    ),
  );

const root = createRoot();
flushSync(() => root.render(React.createElement(App)));
world.settle();
isMount = false;

// One task may yield early, which keeps the states few.
world.yields = 1;

/** The letters are the components that render again. */
type Change = 'a sync' | 'c transition' | 'ab transition';

export const update = (change: Change) => {
  if (updates === limit) return;
  updates++;
  const [changed, priority] = change.split(' ');
  const set = () => {
    for (const name of names.filter(other => changed.includes(other))) {
      setters[name]!(count => count + 1);
    }
  };
  world.event(() => (priority === 'sync' ? flushSync(set) : React.startTransition(set)));
};

/** Time between the parts of a render that yields, which React must not count. */
export const wait = () => {
  if (waits === 1 || world.yields > 0 || world.idle) return;
  waits++;
  world.advance(100_000);
};

/** @fair */
export const run = () => {
  world.runTask();
};

export const runUntilPaint = () => {
  world.runTask(0, 8);
};

export const reportsTheTimes = () => problem === '' && root.errors.length === 0;

export const reportsEachCommit = () =>
  !world.idle || (Object.keys(rendered).length === 0 && Object.keys(passive).length === 0);
