// @mutant react-reconciler/src/ReactFiberNewContext.js :: const forcePropagateEntireTree = true; => const forcePropagateEntireTree = false;
// @mutant react-reconciler/src/ReactFiberNewContext.js :: consumer.flags |= NeedsPropagation; => consumer.flags |= 0;
import {
  atPriority,
  createRoot,
  Data,
  flushSync,
  React,
  SYNC,
  world,
  type HostNode,
} from '../../src/tree.ts';

/**
 * Four components in a chain: a provider, a reader, one that does both, and a
 * reader. The providers have a boundary around their content. Each component is
 * a memo, so it renders only when it has work.
 */
const Context = React.createContext(0);
const {createElement} = React;
/** What hides the content of a provider. */
let boundary: 'none' | 'Activity' | 'Suspense' = 'none';

interface State {
  readonly value: number;
  readonly isHidden: boolean;
  /** What the content of a Suspense boundary waits for. */
  readonly data: Data<null> | null;
}

const dispatch: Record<number, (change: (state: State) => State) => void> = {};

const Gate = React.memo(({data}: {data: Data<null> | null}) => {
  if (data !== null) React.use(data as any);
  return null;
});

/** Between two components is one that doesn't read the context, where a render can stop. */
const Between = React.memo(({node}: {node: number}) => createElement(Component as any, {node}));

const Component: any = React.memo(({node}: {node: 1 | 2 | 3 | 4}) => {
  const seen = React.useContext(Context);
  const [{value, isHidden, data}, setState] = React.useState({
    value: 0,
    isHidden: false,
    data: null,
  });
  const next = node === 4 ? null : createElement(Between as any, {node: node + 1});
  if (node === 2 || node === 4) return createElement('div', {value: {node, seen}}, next);
  dispatch[node] = setState;
  const content = createElement('section', {key: 'content', value: {node}}, next);
  return [
    createElement('div', {key: 'values', value: {node, seen, provides: value}}),
    createElement(
      Context as any,
      {key: 'context', value},
      boundary === 'Activity'
        ? createElement(React.Activity, {mode: isHidden ? 'hidden' : 'visible'}, content)
        : createElement(
            React.Suspense,
            {fallback: null},
            createElement(Gate as any, {key: 'gate', data}),
            content,
          ),
    ),
  ];
});

const root = createRoot();

export const mount = (kind: 'Activity' | 'Suspense') => {
  if (boundary !== 'none') return;
  boundary = kind;
  flushSync(() => root.render(createElement(Component as any, {node: 1})));
  world.settle();
};

let events = 0;
const waiting: Array<Data<null>> = [];

/** Changes a value, a boundary or both: first in a transition, then in an urgent update. */
export const update = (node: 1 | 3, what: 'value' | 'boundary' | 'both') => {
  if (boundary === 'none' || events === 2) return;
  events++;
  const change = (state: State): State => ({
    value: what === 'boundary' ? state.value : 1 - state.value,
    isHidden: what === 'value' ? state.isHidden : !state.isHidden,
    data: what === 'value' ? state.data : state.data === null ? pending : null,
  });
  const pending = new Data<null>();
  if (boundary === 'Suspense' && what !== 'value') waiting.push(pending);
  world.event(() => {
    if (events === 2) atPriority(SYNC, () => dispatch[node](change));
    else React.startTransition(() => dispatch[node](change));
  });
};

/** @fair */
export const run = () => {
  world.runTask();
};

/** @fair */
export const runTimer = () => {
  if (world.idle) world.runTimer();
};

/** @fair */
export const load = () => {
  if (!world.idle) return;
  waiting.shift()?.resolve(null);
};

/** @eventuallyAlways */
export const settles = () => world.idle && waiting.length === 0;

/** @refines ./ContextPropagation.tla */
export const refinesContextPropagation = () => {
  const value = [0, 0, 0, 0];
  const seen = [0, 0, 0, 0];
  const hidden = new Set<number>();
  const visit = (nodes: ReadonlyArray<HostNode>) => {
    for (const {type, value: shown, hidden: isHidden, children} of nodes) {
      if (type === 'section' && isHidden) hidden.add(shown.node);
      if (type === 'div') {
        value[shown.node - 1] = shown.provides ?? 0;
        // The first component is above each provider.
        seen[shown.node - 1] = shown.node === 1 ? 0 : shown.seen;
      }
      visit(children);
    }
  };
  visit(root.container.children);
  return {
    above: [new Set(), new Set([1]), new Set([1, 2]), new Set([1, 2, 3])],
    value,
    seen,
    hidden,
    owed: new Set([2, 3, 4].filter(node => seen[node - 1] !== value[node === 4 ? 2 : 0])),
  };
};
