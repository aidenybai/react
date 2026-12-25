/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {compile, load, read} from '../../src/compiler-program.ts';
import {check} from '../../src/World.ts';
import {makeWalk, type Walk} from './walk.ts';

/** The body of each component, with the props `a` and `b`. They follow the Rules of React. */
type Programs = Readonly<Record<string, string>>;

// tla-ts takes some seconds to compile a component, so the specs have the ones that it takes to notice
// a mistake in each pass. `fuzz.ts` has all of them, in Node.

const getParameter = (body: string) => (body.includes('props.') ? 'props' : '{a, b}');

/** Values, scopes and control flow. The props are 0 or 1. */
export const control: Programs = {
  ArrayAndElement: `const x = [a]; x.push(b); return <p y={x} />;`,
  IndependentValues: `const x = [a]; const y = [b]; return <p x={x} y={y} />;`,
  BranchThatChanges: `const x = []; if (a) x.push(b); return <p y={x} />;`,
  BranchThatAssigns: `let x = [a]; if (b) x = [b, x]; return <p y={x} />;`,
  CrossingRanges: `const x = [a]; const y = [b]; x.push(1); y.push(x.length); return <p x={x} y={y} />;`,
  Alias: `const x = {n: a}; const y = x; y.n = b; return <p y={x} />;`,
  Capture: `const x = {n: a}; const y = [x]; y[0].n = b; return <p x={x} y={y} />;`,
  UnknownCall: `const x = {n: a}; const y = same(x); y.n = b; return <p x={x} />;`,
  Loop: `const x = []; for (const item of LIST) x.push(item + a); return <p y={x} z={b} />;`,
  CountingLoop: `const x = []; for (let i = 0; i <= a; i++) { if (b) continue; x.push(i); } return <p y={x} />;`,
  WhileLoop: `let i = 0; const x = []; while (i < 3) { i++; if (i === a) break; x.push(i); } return <p y={x} z={b} />;`,
  DoWhile: `let i = a; const x = [b]; do { x.push(i); i++; } while (i < 2); return <p y={x} />;`,
  ForIn: `const x = []; for (const key in {n: a, m: b}) x.push(key); return <p y={x} z={a} />;`,
  SwitchWithFallthrough: `const x = [a]; switch (b) { case 0: x.push(2); case 1: x.push(3); break; default: x.push(4); } return <p y={x} />;`,
  Label: `const x = [a]; out: { if (b) break out; x.push(1); } return <p y={x} />;`,
  EarlyReturn: `const x = [a]; if (b) return <p x={x} />; x.push(b); return <q y={x} />;`,
  EarlyReturnInScope: `const x = []; if (a) { x.push(b); return x; } x.push(a); return x;`,
  TryAndThrow: `const x = [a]; try { check(b); x.push(1); } catch (error) { x.push(error.message); } return <p y={x} />;`,
  Closure: `const get = () => a + b; return <p y={get} z={get()} />;`,
  ClosureThatChanges: `const x = [a]; const add = item => { x.push(item); }; add(b); return <p y={x} />;`,
  ClosureThatAssigns: `let x = a; const set = () => { x = b; }; set(); return <p y={[x]} />;`,
  HoistedFunction: `const get = () => later(); const later = () => [a, b]; return <p y={get()} />;`,
  RecursiveFunction: `const count = n => (n > 0 ? [n, count(n - 1)] : [a]); return <p y={count(b)} />;`,
  ImmediateFunction: `const x = (() => { if (a) return [b]; return [a]; })(); return <p y={x} />;`,
  Destructuring: `const {n, ...rest} = {n: a, m: b}; const [first, second = [n]] = [rest]; return <p x={first} y={second} />;`,
  AssignInDestructuring: `let x; let y; [x, y] = [[a], [b]]; return <p x={x} y={y} />;`,
  OptionalChain: `const x = a ? {n: {m: b}} : null; return <p y={[x?.n.m]} z={x?.n} />;`,
  PropertyDependency: `const o = {n: a, m: [b]}; const x = [o.n]; return <p x={x} y={o.m} />;`,
  Logical: `const x = a && [b]; const y = b || [a]; return <p x={x} y={y ?? null} />;`,
  Ternary: `const x = a ? [b] : {b}; return <p y={x} />;`,
  Template: 'const x = [`${a}-${b}`]; return <p y={x} />;',
  Constant: `const one = 1; const x = one + 1 === 2 ? [a] : [b]; return <p y={x} z={b} />;`,
  ConstantObject: `const x = {n: 1}; return <p y={x} z={a + b} />;`,
  MethodCall: `const x = [a, b]; const y = x.map(item => [item]); return <p y={y} z={y.join()} />;`,
  ObjectMethod: `const x = {get() { return [a]; }}; return <p y={x.get()} z={b} />;`,
  NestedElements: `return <div><p y={[a]}>{b}</p>{a ? <q /> : null}text</div>;`,
  Fragment: `return <><p y={a} />{[b].map(item => <q key={item} y={item} />)}</>;`,
  Increment: `let x = a; x++; x += b; const y = [x]; return <p y={y} />;`,
  DeleteAndIn: `const x = {n: a, m: b}; delete x.n; return <p y={x} z={'n' in x} />;`,
  Spread: `const x = {n: a}; const y = {...x, m: [b]}; return <p x={[...LIST, a]} y={y} />;`,
  NestedScopes: `const x = []; const y = [a]; if (b) { const z = [y]; x.push(z); } return <p x={x} y={y} />;`,
  ReassignedInBranches: `let x = null; if (a) { x = [b]; } else { x = [a]; } const y = [x]; return <p y={y} />;`,
  UnusedValue: `const x = [a]; const unused = [b]; x.push(1); return <p y={x} />;`,
  LocalArray: `const x = [a]; let n = 1; if (x[0]) n = 2; return <p y={n} z={b} />;`,
  PassedArray: `const x = [a]; same(x); return <p y={b} />;`,
  RegularExpression: `const x = 'a1'.replace(/[0-9]/, String(a)); return <p y={[x, b]} />;`,
  Sequence: `let x = 0; const y = [(x = a, x + 1)]; return <p y={y} z={x + b} />;`,
};

/** Functions that a component makes and calls, and what the compiler works out before it runs. */
export const functions: Programs = {
  GlobalLikeTemporary: `const x = [a]; return <p x={x} y={[t1, b]} />;`,
  KnownFunctionOfArgument: `const x = [a]; const y = [b]; const put = own => { y.push(own.length > 0); }; put(x); return <p x={x} y={y} />;`,
  PhiOfSame: `let x = 1; if (a) x = 1; const y = x === 1 ? [b] : a; return <p y={y} />;`,
  ConstantBranch: `const n = 0; let x = a; if (n) x = b; return <p y={[x]} />;`,
  LabelOnly: `const x = [a]; one: { x.push(1); } two: { if (b) { break two; } x.push(2); } return <p y={x} />;`,
  TryInFunction: `const f = () => { try { check(a); return 1; } catch (e) { return [e.message, b]; } }; return <p y={f()} />;`,
  FunctionInBranch: `const x = [a]; let f = () => x; if (b) f = () => { x.push(b); return x; }; return <p y={f()} />;`,
  HookAfterChange: `const x = [a]; const [y] = useState(0); const z = [y]; x.push(b); return <p x={x} y={z} />;`,
  IifeWithLoop: `const x = (() => { for (const item of LIST) if (item === 7 + a) return [item]; return b; })(); return <p y={x} />;`,
};

/** Reads of `a.n.m`, where each part may be missing. `b` is 0 or 1. */
export const paths: Programs = {
  Read: `const x = [a.n.m]; return <p y={x} z={b} />;`,
  ReadInBranch: `const x = []; if (b) x.push(a.n.m); return <p y={x} />;`,
  ReadInBothBranches: `const x = []; if (b) { x.push(a.n.m); } else { x.push(a.n); } return <p y={x} />;`,
  ReadAfterReturn: `if (!a) return null; const x = [a.n]; if (b) x.push(a.n.m); return <p y={x} />;`,
  ReadAfterBreak: `const x = []; out: { if (b) break out; x.push(a.n); } return <p y={x} />;`,
  ReadInTest: `const x = a && a.n ? [a.n.m] : [b]; return <p y={x} />;`,
  ReadInLogical: `const x = [b && a.n.m, a || b]; return <p y={x} />;`,
  ReadInTernary: `const x = [b ? a.n.m : a]; return <p y={x} />;`,
  ReadInLoop: `const x = []; for (const item of LIST) { if (b) x.push(a.n.m, item); } return <p y={x} />;`,
  ReadInLoopTest: `const x = []; for (let i = 0; i < a.n.m.length; i++) x.push(i + b); return <p y={x} />;`,
  ReadInSwitch: `const x = []; switch (b) { case 0: x.push(a.n); break; default: x.push(a.n.m); } return <p y={x} />;`,
  ReadInTry: `const x = []; try { x.push(a.n.m); } catch { x.push(b); } return <p y={x} />;`,
  OptionalRead: `const x = [a?.n?.m]; return <p y={x} z={b} />;`,
  OptionalFirst: `const x = [a?.n.m]; return <p y={x} z={b} />;`,
  OptionalLast: `const x = [a.n?.m]; return <p y={x} z={b} />;`,
  OptionalAndRead: `const x = [a?.n]; if (b) x.push(a.n.m); return <p y={x} />;`,
  OptionalCall: `const x = [a?.n?.m?.join()]; return <p y={x} z={b} />;`,
  OptionalIndex: `const x = [a?.n?.m?.[b]]; return <p y={x} />;`,
  Nullish: `const x = [(a ?? {n: b}).n]; return <p y={x} />;`,
  WholeAndPart: `const x = [a, a?.n?.m]; return <p y={x} z={b} />;`,
  Part: `const n = a?.n; const x = [n?.m]; return <p y={x} z={n} />;`,
  Parts: `const {n} = a; const x = [n]; if (b) x.push(n.m); return <p y={x} />;`,
  PartOfNew: `const o = {n: a, m: b}; const x = [o.n.n.m]; return <p y={x} z={o.m} />;`,
  PartOfAssigned: `let c = a; if (b) c = {n: {m: 2}}; const x = [c.n.m]; return <p y={x} />;`,
  PartInFunction: `const get = () => (a ? a.n : b); return <p y={get} />;`,
  PartInCalledFunction: `const get = () => a.n.m; const x = [get()]; return <p y={x} z={b} />;`,
  OptionalFirstInScope: `const x = []; x.push(a?.n.m); return <p y={x} z={b} />;`,
  ReadInCalledFunction: `const x = []; const get = () => a.n.m; x.push(get()); return <p y={x} z={b} />;`,
  ReadOfProps: `const x = []; x.push(props.a.n.m); return <p y={x} z={props.b} />;`,
};

/** Calls of hooks. The props are 0 or 1. */
export const hooks: Programs = {
  ManualMemo: `const x = useMemo(() => [a], [a]); const get = useCallback(() => b, [b]); return <p y={x} z={get} />;`,
  Hook: `const [x] = useState(() => 7); const y = [x, a]; const z = use(CONTEXT); return <p x={x} y={y} z={[z, b]} />;`,
  HookBetween: `const x = [a]; const [y] = useState(1); x.push(b); return <p x={x} y={y} />;`,
  HookInRange: `const x = [a]; x.push(useState(1)[0]); x.push(b); return <p y={x} />;`,
  HookAndLoop: `const x = []; useOwn(0); for (const item of LIST) x.push(<q>{[a]}</q>); return <p y={x} z={b} />;`,
  HookOfValue: `const x = useOwn([a]); const y = [x]; return <p y={y} z={b} />;`,
  HookOfFunction: `const x = useOwn(() => [a, b]); return <p y={x()} />;`,
  UseInBranch: `const x = [a]; if (b) x.push(use(CONTEXT)); return <p y={x} />;`,
  Setter: `const [x, set] = useState(1); const get = () => { set(a); return x; }; return <p y={get} z={b} />;`,
  Ref: `const ref = useRef(null); const get = () => ref.current; const x = [ref, a]; return <p y={get} z={x} w={b} />;`,
  Effect: `const x = [a]; useEffect(() => { check(0); }, [x]); return <p y={x} z={b} />;`,
  ReturnBeforeHook: `const x = [a]; const y = useOwn(x); if (b) return null; y; return <p y={x} />;`,
  Reducer: `const [x, send] = useReducer(own => own, {n: a}); return <p y={[x, b]} z={() => send(b)} />;`,
};

/** Has every `length` numbers below `count` in a row. */
const getWalk = (count: number, length: number): ReadonlyArray<number> => {
  const numbers = Array.from({length: count}, (_, index) => index);
  const walk = Array.from({length: length - 1}, () => 0);
  const seen = new Set<string>();
  for (;;) {
    const last = walk.slice(walk.length - length + 1);
    const next = numbers.findLast(own => !seen.has([...last, own].join()));
    if (next === undefined) return walk;
    seen.add([...last, next].join());
    walk.push(next);
  }
};

/** A result as text, with what each function gives and with the places that share an object. */
export const show = (value: unknown): string => {
  const seen = new Map<unknown, number>();
  const text = JSON.stringify(value, (_, own) => {
    if (typeof own === 'function') return ['function', own()];
    if (typeof own !== 'object' || own === null) return own;
    if (seen.has(own)) return `object ${seen.get(own)}`;
    seen.set(own, seen.size);
    return own;
  });
  return text ?? 'undefined';
};

/** The objects in a value, with the ones in what its functions give. */
const getInside = (value: unknown): ReadonlySet<unknown> => {
  const seen = new Set<unknown>();
  const queue = [value];
  for (const own of queue) {
    if (typeof own === 'function') queue.push(own());
    if (typeof own !== 'object' || own === null || seen.has(own)) continue;
    seen.add(own);
    queue.push(...Object.values(own));
  }
  return seen;
};

const getPart = (props: object, path: string): unknown =>
  path.split('.').reduce<any>((own, key) => own?.[key], props);

/** The hooks that the last render called, and what it gave them. */
let calls: Array<string> = [];
let arguments_: Array<unknown> = [];
const hook =
  <A extends ReadonlyArray<unknown>, R>(name: string, run: (...args: A) => R) =>
  (...args: A): R => {
    calls.push(name);
    arguments_.push(args);
    return run(...args);
  };
const set = () => {};
const ref = {current: 9};
/** What the components import. The hooks give the same in each render. */
const scope = {
  LIST: [7, 8],
  CONTEXT: {},
  t1: 'own',
  same: (own: unknown) => own,
  check: (own: unknown) => {
    if (own) throw new Error('thrown');
  },
  // `use` may be in a branch, and the hooks of React Compiler's own work are gone.
  use: () => 5,
  useMemo: (make: () => unknown) => make(),
  useCallback: (own: unknown) => own,
  useEffect: hook('useEffect', () => {}),
  useOwn: hook('useOwn', (own: unknown) => own),
  useRef: hook('useRef', () => ref),
  useState: hook('useState', (own: unknown) => [typeof own === 'function' ? own() : own, set]),
  useReducer: hook('useReducer', (_: unknown, own: unknown) => [own, set]),
};

/** Compiles each of the components and renders it. */
export const prepare = (
  programs: Programs,
  names: ReadonlyArray<string>,
  props: ReadonlyArray<Readonly<Record<'a' | 'b', unknown>>>,
  {
    length,
    unkept = [],
    local = [],
    needs = {},
    slots = {},
  }: {
    readonly length: number;
    /** The components that may give another result for the same props. */
    readonly unkept?: ReadonlyArray<string>;
    /** The components that shouldn't keep an object that only they use. */
    readonly local?: ReadonlyArray<string>;
    /**
     * The one prop that a part of a result comes from, or a part of a prop as `a.n`. The part of the
     * result stays the same until that changes.
     */
    readonly needs?: Readonly<Record<string, Readonly<Record<string, string>>>>;
    /** How many slots of the cache a component needs: one for each prop to compare and each result. */
    readonly slots?: Readonly<Record<string, number>>;
  },
): Walk => {
  const walk = getWalk(props.length, length);

  /** Renders once: the result, and what a user sees of it. */
  const render = (run: (props: object) => unknown, own: object) => {
    calls = [];
    arguments_ = [];
    let result: unknown;
    let isThrown = false;
    try {
      result = run(own);
    } catch {
      isThrown = true;
    }
    return {result, text: isThrown ? 'thrown' : `${calls.join()} ${show(result)}`, isThrown};
  };

  const checkOne = (name: string) => {
    const text =
      `import {use, useCallback, useEffect, useMemo, useReducer, useRef, useState} from 'react';\n` +
      `import {CONTEXT, LIST, check, same, t1, useOwn} from './shared';\n` +
      `export function ${name}(${getParameter(programs[name])}) { ${programs[name]} }`;
    const {program, skipped} = compile(text, {
      compilationMode: 'all',
      environment: {assertValidMutableRanges: true},
    });
    const {
      functions: [run],
      mount,
      getCache,
    } = load(program, [name], scope);
    const [original] = load(read(text).program, [name], scope).functions;
    check(skipped.length === 0, `the compiler takes ${name}`);
    const expected = props.map(own => render(original, own).text);
    mount();
    let before:
      | {readonly slot: number; readonly result: unknown; readonly shown: string}
      | undefined;
    for (const slot of walk) {
      const {result, text, isThrown} = render(run, props[slot]);
      check(text === expected[slot], `${name} renders the same`);
      if (before !== undefined) {
        check(show(before.result) === before.shown, `${name} leaves what it rendered before`);
        check(
          before.slot !== slot || before.result === result || unkept.includes(name),
          `${name} keeps its result for the same props`,
        );
      }
      if (local.includes(name)) {
        const reached = getInside([result, arguments_]);
        check(
          getCache().every(own => typeof own !== 'object' || own === null || reached.has(own)),
          `${name} keeps nothing that no one can see`,
        );
      }
      check(
        slots[name] === undefined || getCache().length <= slots[name],
        `${name} compares nothing that can't change`,
      );
      for (const [part, prop] of Object.entries(needs[name] ?? {})) {
        check(
          before === undefined ||
            isThrown ||
            getPart(props[before.slot], prop) !== getPart(props[slot], prop) ||
            (before.result as any)[part] === (result as any)[part],
          `${name} keeps ${part} for the same ${prop}`,
        );
      }
      before = isThrown ? undefined : {slot, result, shown: show(result)};
    }
    mount();
  };
  return makeWalk(names.map(name => () => checkOne(name)));
};
