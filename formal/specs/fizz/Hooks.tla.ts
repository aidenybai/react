// A component that suspends between its hooks starts over with the state that it had.
// @mutant react-server/src/ReactFizzHooks.js :: didScheduleRenderPhaseUpdate = true; => didScheduleRenderPhaseUpdate = false;
// @mutant react-server/src/ReactFizzThenable.js :: fulfilledThenable.value = fulfilledValue; => fulfilledThenable.value = undefined;
import {Browser} from './Browser.ts';
import {Deferred, h, React, Render, world} from './Fizz.ts';

const {createContext, use, Suspense} = React;
const waits = {first: new Deferred(), second: new Deferred(), sibling: new Deferred()};
type Name = 'first' | 'second' | 'sibling';

const Context = createContext('default');
const log: Array<string> = [];
let attempts = 0;
let made = 0;

/** A promise of a component that doesn't cache it: a new one in each attempt, never settled at once. */
const load = (name: Name): any => {
  made++;
  return {
    then: (resolve: (value: unknown) => void, reject: (error: unknown) => void) =>
      waits[name].then(value => queueMicrotask(() => resolve(value)), reject),
  };
};

const Component = () => {
  attempts++;
  const first = use(load('first'));
  const id = React.useId();
  const [count, setCount] = React.useState(() => 1);
  // An update while rendering runs the component again before its children.
  if (count < 3) setCount((value: number) => value + 1);
  const [sum, add] = React.useReducer((state: number, by: number) => state + by, 10);
  if (sum === 10) add(5);
  const memo = React.useMemo(() => `${first}${count}`, [first, count]);
  const ref = React.useRef('ref');
  const second = use(load('second'));
  const context = use(Context);
  const store = React.useSyncExternalStore(
    () => () => {},
    () => 'client',
    () => 'server',
  );
  const [isPending] = React.useTransition();
  const deferred = React.useDeferredValue('value', 'initial');
  const [optimistic] = React.useOptimistic('state');
  const [action] = React.useActionState(async () => 'later', 'now');
  React.useEffect(() => void log.push('effect'));
  React.useLayoutEffect(() => void log.push('layout effect'));
  React.useInsertionEffect(() => void log.push('insertion effect'));
  React.useImperativeHandle(ref, () => log.push('handle'));
  const values = [first, second, id, count, sum, memo, ref.current, context, store, isPending];
  return h('p', {title: id}, [...values, deferred, optimistic, action].join());
};
const Sibling = () => h('i', {title: React.useId()}, use(load('sibling')));

const render = Render.start(
  h(
    'main',
    null,
    h(
      Context,
      {value: 'provided'},
      h(Suspense, {fallback: 'wait'}, h(Component), h(Sibling), h('b', null, use === null)),
    ),
    h(Context, {value: 'other'}, h(Suspense, {fallback: 'wait'}, h(Sibling))),
  ),
);

export const settle = (name: Name) => {
  if (!waits[name].isSettled) waits[name].resolve(name);
};
export const run = () => {
  world.runTask();
};
export const pull = () => {
  if (!render.isFlowing && render.ended === 'open') render.flow();
};

const wanted = 'first,second,ID,3,15,first3,ref,provided,server,false,initial,state,now'.split(
  ',ID,',
);

/** Whatever order the data comes in, each hook gives what it gives without waiting. */
export const hooksGiveOneResult = () => {
  if (render.ended === 'open') return true;
  const browser = new Browser(render.output);
  const p = browser.document.elements.find(element => element.tagName === 'P')!;
  const ids = browser.document.elements.map(element => element.attributes.title).filter(Boolean);
  return (
    p.text === `${wanted[0]},${p.attributes.title},${wanted[1]}` &&
    ids.length === 3 &&
    new Set(ids).size === 3
  );
};

/** One attempt for each time that it waits, and no effects on a server. */
export const doesNoExtraWork = () => attempts <= 9 && log.length === 0;

/** Each attempt makes its promises again, and still gets on. */
export const nothingIsStuck = () =>
  !world.idle ||
  !render.isFlowing ||
  !(waits.first.isSettled && waits.second.isSettled && waits.sibling.isSettled);
