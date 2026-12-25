// After https://react.dev/reference/react/ViewTransition, on host/ViewTransition.js. First the class of
// each element in the pictures that the browser takes, for all kinds of changes, values of the prop for
// that kind and of `default`, and types. Then what a window of 3 lines on a page of 12 changes: where
// a boundary comes, goes, moves, or becomes another of its name, on both sides of the window. Left out:
// repros/bugs/dom-view-transition-share-none-enters.ts and
// repros/undecided/dom-view-transition-share-outside-viewport.ts.
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: instance.style.viewTransitionClass = className; => void 0;
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: rect.top <= ownerWindow.innerHeight => true
// @mutant react-dom-bindings/src/client/ReactFiberConfigDOM.js :: rect.bottom >= 0 && => true &&
import {getProblem, law} from '../../src/dom-laws.ts';
import {
  act,
  createRoot,
  h,
  page,
  React,
  show,
  window as view,
  world,
} from '../../src/dom-view-transition.ts';

const window: any = view;
const {ViewTransition} = React as any;
const addTransitionType: (type: string) => void = (React as any).addTransitionType;

/** Goes from one page to the other in a transition, up to the end. */
const change = (root: any, to: unknown, types: ReadonlyArray<string> = []) => {
  world.event(() =>
    React.startTransition(() => {
      types.forEach(addTransitionType);
      root.render(to);
    }),
  );
  world.settle();
  world.event(page.capture);
  world.settle();
};
const finish = (root: any) => {
  world.event(page.finish);
  world.settle();
  if (/view-transition/i.test(show(root.container)))
    throw new Error(`left ${show(root.container)}`);
  act(() => root.unmount());
  world.settle();
};

type Value = string | Readonly<Record<string, string>> | undefined;
const values: ReadonlyArray<Value> = [
  undefined,
  'auto',
  'none',
  'one',
  {x: 'forX', y: 'forY', default: 'other'},
  {x: 'none', y: 'forY'},
];
const defaults: ReadonlyArray<Value> = [undefined, 'none', 'two', {y: 'forYToo', default: 'none'}];
const typeSets = [[], ['x'], ['y'], ['x', 'y']];
/** The class for a value: all types that match count, and `none` beats the others. */
const pick = (value: Value, types: ReadonlyArray<string>): string | undefined => {
  if (typeof value !== 'object') return value;
  const matches = types.flatMap(type => value[type] ?? []);
  if (matches.includes('none')) return 'none';
  return matches.length > 0 ? matches.join(' ') : value.default;
};
const kinds = ['enter', 'exit', 'update', 'share'] as const;
const getClasses = (kind: (typeof kinds)[number], value: Value, others: Value) => {
  for (const types of typeSets) {
    const boundary = (key: string, text: string) => {
      const props = {key, name: 'hero', default: others, [kind]: value};
      return h(ViewTransition, props, h('p', null, text), h('p', null, 'x'));
    };
    const [from, to] = {
      enter: [null, boundary('a', '1')],
      exit: [boundary('a', '1'), null],
      update: [boundary('a', '1'), boundary('a', '2')],
      share: [boundary('a', '1'), boundary('b', '1')],
    }[kind];
    const picked = pick(value, types) ?? pick(others, types) ?? 'auto';
    if (kind === 'share' && picked === 'none') continue;
    const root = createRoot();
    act(() => root.render(h('main', null, from)));
    world.settle();
    const {started} = page;
    change(root, h('main', null, to), types);
    // Without a name there is no transition, or one for nothing.
    const isStarted = page.started > started;

    const className = picked === 'auto' ? '' : picked;
    // Two elements, so two names.
    const expected = picked === 'none' ? '' : `hero:${className},hero_1:${className}`;
    const [old, next] = (isStarted ? [page.old, page.next] : [[], []]).map(picture =>
      picture.map(item => `${item.name}:${item.className}`).join(),
    );
    const what = `${kind} ${JSON.stringify([value, others, types])}`;
    if (picked !== 'none' && `${page.types ?? ''}` !== `${types}`)
      throw new Error(`${what}: types ${page.types}`);
    if (old !== (kind === 'enter' ? '' : expected)) throw new Error(`${what}: old ${old}`);
    if (next !== (kind === 'exit' ? '' : expected)) throw new Error(`${what}: new ${next}`);
    finish(root);
  }
};
export const givesClasses = () =>
  law(() => {
    window.innerHeight = 1000;
    for (const kind of kinds)
      for (const value of values) for (const others of defaults) getClasses(kind, value, others);
  });

const height = 12;
const inWindow = 3;
type Place = number | null;
const places: ReadonlyArray<Place> = [null, 0, 1, 6, 10];
const moves = (scroll: number, from: Place, to: Place, isOther: boolean) => {
  const calls: Array<string> = [];
  const getPage = (place: Place, key: string) => {
    const tell = (kind: string) => () => void calls.push(kind);
    const props = {
      key,
      name: 'hero',
      onEnter: tell('enter'),
      onExit: tell('exit'),
      onUpdate: tell('update'),
      onShare: tell('share'),
    };
    const lines = [...Array(place === null ? height : height - 1).keys()].map(line =>
      h('p', {key: line}, `${line}`),
    );
    if (place !== null) lines.splice(place, 0, h(ViewTransition, props, h('p', null, 'a')));
    return h('main', null, lines);
  };
  const isSeen = (place: Place) => place !== null && place >= scroll && place < scroll + inWindow;
  if (isOther && isSeen(from) && !isSeen(to)) return;
  const root = createRoot();
  act(() => root.render(getPage(from, 'a')));
  world.settle();
  window.scrollTo(0, scroll * 10);
  change(root, getPage(to, isOther ? 'b' : 'a'));
  let expected = '';
  if (from === null || to === null || isOther) {
    if (isSeen(from) && isSeen(to)) expected = 'share';
    else if (isSeen(from)) expected = 'exit';
    else if (isSeen(to)) expected = 'enter';
  } else if (from !== to && (isSeen(from) || isSeen(to))) expected = 'update';
  if (calls.join() !== expected)
    throw new Error(`${from} to ${to} ${isOther} at ${scroll}: ${calls}, not ${expected}`);
  finish(root);
};
export const animatesInTheWindow = () =>
  law(() => {
    window.innerHeight = inWindow * 10;
    for (const scroll of [0, 5])
      for (const from of places)
        for (const to of places)
          for (const isOther of from === null || to === null ? [false] : [false, true])
            moves(scroll, from, to, isOther);
  });
export const holds = () => getProblem() === '';
