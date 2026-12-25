// @mutant react-reconciler/src/ReactFiberViewTransitionComponent.js :: className += ' ' + match; => className = match;
// @mutant react-reconciler/src/ReactFiberViewTransitionComponent.js :: instance.autoName = name; => void 0;
import {createRoot, flushSync, Host, React, world, type HostNode} from '../../src/commit-stable.ts';

/**
 * The name and the class that a `<ViewTransition>` gives its node for the browser. Each check runs
 * whole view transitions and reads the two in the old and in the new snapshot.
 */
type Prop = 'absent' | 'auto' | 'none' | 'class' | 'types' | 'quiet';
type Types = '' | 'x' | 'y' | 'xy' | 'yx' | 'z';
type Name = 'absent' | 'auto' | 'own';

type Value = undefined | string | Readonly<Record<string, string>>;
const getValue = (prop: Prop, prefix: string): Value => {
  if (prop === 'absent') return undefined;
  if (prop === 'class') return prefix;
  if (prop === 'types') return {x: `${prefix}x`, y: `${prefix}y`, default: `${prefix}default`};
  if (prop === 'quiet') return {x: `${prefix}x`, y: 'none'};
  return prop;
};
/** What the docs say of one prop: all types that match count, and `none` beats the others. */
const pick = (value: Value, types: ReadonlyArray<string>): string | undefined => {
  if (typeof value !== 'object') return value;
  const matches = types.map(type => value[type]).filter(match => match !== undefined);
  if (matches.includes('none')) return 'none';
  return matches.length > 0 ? matches.join(' ') : value.default;
};

Host.host.animates = true;
const root = createRoot();
/** One check for each run, since React counts the names. */
let isUsed = false;
/** The first thing that isn't as documented. */
let problem = '';
const check = (condition: boolean, message: string) => {
  if (!condition && problem === '') problem = message;
};

interface Seen {
  readonly name: string;
  readonly className: string | null;
}
const readNodes = (node: HostNode): Array<HostNode> => [node, ...node.children.flatMap(readNodes)];
const read = (): Array<Seen> =>
  readNodes(root.container)
    .filter(node => node.transitionName !== undefined)
    .map(node => ({name: node.transitionName!, className: node.transitionClass ?? null}));

/** Commits `element` in a view transition, and gives what the two snapshots have. */
const animate = (element: unknown, types: ReadonlyArray<string> = []): Array<Array<Seen>> => {
  const snapshots: Array<Array<Seen>> = [];
  Host.host.onStart = () => snapshots.push(read());
  world.event(() =>
    React.startTransition(() => {
      for (const type of types) React.addTransitionType(type);
      root.render(element);
    }),
  );
  for (let turn = 0; turn < 20 && !(world.idle && Host.host.transition === null); turn++) {
    world.settle();
    const {transition} = Host.host;
    if (transition === null) continue;
    const isMutation = transition.steps.length === 3;
    world.event(() => Host.stepTransition());
    if (isMutation) snapshots.push(read());
  }
  check(read().length === 0, 'A name stays after the view transition');
  return snapshots;
};
const clear = () => {
  flushSync(() => root.render(null));
  world.settle();
};

export const picksTheClass = (
  defaultProp: Prop,
  eventProp: Prop,
  types: Types,
  event: 'enter' | 'update',
) => {
  if (isUsed) return;
  isUsed = true;
  const active = [...types];
  const create = (value: number) =>
    React.createElement(
      React.ViewTransition,
      {name: 'own', default: getValue(defaultProp, 'd'), [event]: getValue(eventProp, 'e')},
      React.createElement('p', {value}),
    );
  if (event === 'update') {
    flushSync(() => root.render(create(0)));
    world.settle();
  }
  const [before = [], after = []] = animate(create(1), active);
  const wanted =
    pick(getValue(eventProp, 'e'), active) ?? pick(getValue(defaultProp, 'd'), active) ?? 'auto';
  const shown = wanted === 'none' ? '' : `own ${wanted === 'auto' ? null : wanted}`;
  const print = (seen: ReadonlyArray<Seen>) =>
    seen.map(({name, className}) => `${name} ${className}`).join();
  check(print(after) === shown, `The new snapshot has ${print(after)}, not ${shown}`);
  const old = event === 'update' ? shown : '';
  check(print(before) === old, `The old snapshot has ${print(before)}, not ${old}`);
  clear();
};

/** A boundary without a name of its own gets one, which it keeps while it is mounted. */
export const namesBoundaries = (first: Name, second: Name, later: Name) => {
  if (isUsed) return;
  isUsed = true;
  const create = (value: number, names: ReadonlyArray<Name>) =>
    names.map((name, key) =>
      React.createElement(
        React.ViewTransition,
        {key, ...(name === 'absent' ? {} : {name: name === 'own' ? `own${key}` : name})},
        React.createElement('p', {value}),
      ),
    );
  const names = [
    [first, second],
    [later, second],
    [first, second],
  ].map(props => ({
    props,
    seen: undefined as ReadonlyArray<string> | undefined,
  }));
  for (const [value, turn] of names.entries()) {
    turn.seen = animate(create(value, turn.props), [])
      .at(-1)
      ?.map(({name}) => name);
    check(turn.seen?.length === 2, 'Both boundaries have a name');
  }
  const automatic = [new Set<string>(), new Set<string>()];
  for (const {props, seen} of names) {
    props.forEach((name, key) => {
      if (name === 'own') check(seen![key] === `own${key}`, 'The name is the one of the prop');
      else automatic[key].add(seen![key]);
    });
  }
  const all = automatic.flatMap(set => [...set]);
  check(
    automatic.every(set => set.size <= 1),
    'A boundary keeps the name that React gave it',
  );
  check(new Set(all).size === all.length, 'Two boundaries have two names');
  check(
    all.every(name => /^_t_[0-9a-v]+_$/.test(name)),
    'React makes the name',
  );
  clear();
};

export const followsTheDocs = () => problem === '';
