/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * Checks `react-debug-tools` in plain Node: `node src/devtools-inspect-hooks.ts`.
 * It is no `*.tla.ts` because `inspectHooks` reads the names of custom hooks from
 * `Error.stack`, which tla-ts refuses to give (repros/gaps/devtools-error-stack.tla.ts).
 * It calls each law with every value of its parameters, and exits with 1 on a failure.
 */
import vm from 'node:vm';
import ErrorStackParser from 'error-stack-parser';
import {check} from './World.ts';
import {createRoot, flushSync, React, world} from './devtools-react.ts';
import {
  inspectHooks,
  inspectHooksOfFiber,
} from '../.source/devtools/packages/react-debug-tools/src/ReactDebugHooks.js';

(globalThis as any).parseErrorStack = (error: Error) => ErrorStackParser.parse(error);

/** What a component calls: hooks of React, and custom hooks with what they call. */
const allCalls = [
  '',
  'State',
  'Context',
  'A(State)',
  'A(State Ref)',
  'A(B(Memo))',
  'B(A(State) A(State))',
  'B(Ref A(B(Effect) Id) Context)',
  'A=a(State)',
  'B=b(A=a(Ref) State)',
] as const;
type Call = (typeof allCalls)[number];

const Theme = React.createContext('light');
const promise: any = Object.assign(Promise.resolve(5), {status: 'fulfilled', value: 5});
const calls: Record<string, string> = {
  State: "React.useState('state')",
  Reducer: "React.useReducer((state) => state, 'reducer')",
  Ref: "React.useRef('ref')",
  Memo: "React.useMemo(() => 'memo', [])",
  Callback: 'React.useCallback(callback, [])',
  Context: 'React.useContext(Theme)',
  Use: 'React.use(promise)',
  Effect: 'React.useEffect(callback)',
  LayoutEffect: 'React.useLayoutEffect(callback)',
  InsertionEffect: 'React.useInsertionEffect(callback)',
  ImperativeHandle: 'React.useImperativeHandle(null, callback)',
  EffectEvent: 'React.useEffectEvent(callback)',
  Id: 'React.useId()',
  DeferredValue: "React.useDeferredValue('deferred')",
  Transition: 'React.useTransition()',
  SyncExternalStore: "React.useSyncExternalStore(() => callback, () => 'store', () => 'store')",
  ActionState: "React.useActionState((state) => state, 'action')",
  Optimistic: "React.useOptimistic('optimistic')",
};
const callback = () => {};

interface Hook {
  readonly name: string;
  readonly label: string | undefined;
  readonly hooks: ReadonlyArray<Hook>;
}

const parse = (text: string): Array<Hook> => {
  const tokens = text.match(/\w+(=\w+)?|[()]/g) ?? [];
  const read = (): Array<Hook> => {
    const hooks: Array<Hook> = [];
    while (tokens.length > 0 && tokens[0] !== ')') {
      const [name, label] = tokens.shift()!.split('=');
      let inner: Array<Hook> = [];
      if (tokens[0] === '(') {
        tokens.shift();
        inner = read();
        tokens.shift();
      }
      hooks.push({name, label, hooks: inner});
    }
    return hooks;
  };
  return read();
};

/** Writes the component as a file of its own: the inspection reads names and places from stacks. */
const createComponent = (text: string): any => {
  const functions: Array<string> = [];
  const write = ({name, label, hooks}: Hook): string => {
    if (hooks.length === 0) return calls[name];
    const lines = hooks.map(write);
    if (label !== undefined) lines.push(`React.useDebugValue('${label}')`);
    const holder = `module${functions.length}`;
    functions.push(`const ${holder} = {use${name}() {\n${lines.join(';\n')};\n}};`);
    return `${holder}.use${name}()`;
  };
  const lines = parse(text).map(write);
  const source = `(function (React, Theme, promise, callback) {
${functions.join('\n')}
return function App() {
${lines.join(';\n')};
return null;
};
})`;
  return vm.runInThisContext(source, {filename: '/app/App.js'})(React, Theme, promise, callback);
};

const show = (tree: ReadonlyArray<any>): string =>
  tree
    .map(({name, value, subHooks}) => {
      if (subHooks.length === 0) return name;
      return `${name}${value === undefined ? '' : `=${value}`}(${show(subHooks)})`;
    })
    .join(' ');

/** The hooks of a component come back as the tree of calls that they were. */
const showsCustomHooks = (first: Call, second: Call, third: Call) => {
  const text = [first, second, third].filter(call => call !== '').join(' ');
  const shown = show((inspectHooks as any)(createComponent(text), {}));
  check(shown === text, `${text} is shown as ${shown}`);
};

const allPrimitives = [
  'State',
  'Reducer',
  'Ref',
  'Memo',
  'Callback',
  'Context',
  'Use',
  'Effect',
  'LayoutEffect',
  'InsertionEffect',
  'ImperativeHandle',
  'EffectEvent',
  'Id',
  'DeferredValue',
  'Transition',
  'SyncExternalStore',
  'ActionState',
  'Optimistic',
] as const;
type Primitive = (typeof allPrimitives)[number];

const getLeaves = (tree: ReadonlyArray<any>): Array<any> =>
  tree.flatMap(node => (node.subHooks.length === 0 ? [node] : getLeaves(node.subHooks)));

const readsStore: ReadonlyArray<string> = ['Transition', 'SyncExternalStore', 'ActionState'];

/**
 * Each hook of a mounted component has its name and the value that the component
 * has, whatever hook comes before it. The id of a state finds it in the fiber, but
 * not after a hook with several places: see repros/bugs/devtools-edit-wrong-hook.ts.
 */
const readsMountedHooks = (first: Primitive, second: Primitive, isNested: boolean) => {
  const text = isNested ? `A(${first} B(${second} State))` : `${first} ${second} State`;
  const App = createComponent(text);
  const root = createRoot();
  flushSync(() => root.render(React.createElement(App)));
  world.settle();
  const fiber = root.fiberRoot.current.child;
  const tree = (inspectHooksOfFiber as any)(fiber);
  const leaves = getLeaves(tree);
  let hook = fiber.memoizedState;
  for (let id = leaves.at(-1).id; id > 0 && hook !== null; id--) hook = hook.next;
  const found = hook?.memoizedState;
  flushSync(() => root.render(null));
  world.settle();

  check(show(tree) === text, `${text} is shown as ${show(tree)}`);
  const values: Record<string, unknown> = {
    State: 'state',
    Reducer: 'reducer',
    Memo: 'memo',
    Context: 'light',
    Use: 5,
    DeferredValue: 'deferred',
    Transition: false,
    SyncExternalStore: 'store',
    ActionState: 'action',
    Optimistic: 'optimistic',
  };
  leaves.forEach(({name, value, isStateEditable}, index) => {
    if (name in values)
      check(value === values[name], `${name} at ${index} of ${text} has the value ${value}`);
    check(isStateEditable === (name === 'State' || name === 'Reducer'), `${name} is editable`);
  });
  if ([first, second].some(name => readsStore.includes(name))) return;
  check(found === 'state', `the state of ${text} has the id ${leaves[2].id}`);
};

/** The place of a hook is the line that calls it, in the function around it. */
const findsTheSource = (call: 'State' | 'A(State)' | 'A(B(State))') => {
  const names = ['App', ...(call.match(/\b[AB]\b/g) ?? []).map(name => `use${name}`)];
  let tree = (inspectHooks as any)(createComponent(call), {});
  for (const name of names) {
    const [{hookSource, subHooks}] = tree;
    check(hookSource.fileName === '/app/App.js', `${call} is in ${hookSource.fileName}`);
    check(
      hookSource.functionName.endsWith(name),
      `${call} is in ${hookSource.functionName}, not ${name}`,
    );
    tree = subHooks;
  }
};

let count = 0;
for (const first of allCalls)
  for (const second of allCalls)
    for (const third of allCalls) {
      showsCustomHooks(first, second, third);
      count++;
    }
for (const first of allPrimitives)
  for (const second of allPrimitives)
    for (const isNested of [false, true]) {
      readsMountedHooks(first, second, isNested);
      count++;
    }
for (const call of ['State', 'A(State)', 'A(B(State))'] as const) {
  findsTheSource(call);
  count++;
}
process.stdout.write(`ok   ${count} components\n`);
