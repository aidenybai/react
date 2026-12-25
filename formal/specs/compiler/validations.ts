import {compile, load, read} from '../../src/compiler-program.ts';
import {check} from '../../src/World.ts';

/** What a component does that is right in some places only. */
export const acts = {
  readRef: `log(ref.current);`,
  writeRef: `ref.current = a;`,
  setState: `set(a);`,
  assignLocal: `local = a;`,
  assignGlobal: `shared = a;`,
  changeProp: `p.n = a;`,
  callHook: `useOwn();`,
  callImpure: `log(Date.now());`,
  setStateInEffect: `set(a);`,
} as const;
export type Act = keyof typeof acts;

/** Where it does that. `ACT` stands for it. */
export const places = {
  render: `ACT return <p />;`,
  branch: `if (a) { ACT } return <p />;`,
  handler: `const run = () => { ACT }; return <p onClick={run} />;`,
  effect: `useEffect(() => { ACT }); return <p />;`,
  called: `const run = () => { ACT }; run(); return <p />;`,
  calledInBranch: `const run = () => { ACT }; if (a) { run(); } return <p />;`,
  calledByOther: `const run = () => { ACT }; const other = () => { run(); }; other(); return <p />;`,
  handlerOfOther: `const run = () => { ACT }; const other = () => { run(); }; return <p onClick={other} />;`,
} as const;
export type Place = keyof typeof places;

const makeText = (act: Act, place: Place): string => {
  const body = places[place].replace('ACT', acts[act]);
  return `import {useEffect, useRef, useState} from 'react';
    import {log, useOwn} from './own';
    let shared = 0;
    export function Component({a, p}) {
      const ref = useRef(null);
      const [state, set] = useState(0);
      let local = 0;
      log(state, local);
      ${body}
    }`;
};

/** Runs the component without the compiler. Gives when it does the act, for both values of `a`. */
const observe = (act: Act, place: Place): ReadonlyArray<ReadonlyArray<'in' | 'after'>> =>
  [0, 1].map(a => {
    let phase: 'in' | 'after' = 'in';
    const times: Array<'in' | 'after'> = [];
    const later: Array<() => void> = [];
    const text = makeText(act, place).replace(acts[act], `${acts[act]} did();`);
    const {functions} = load(read(text).program, ['Component'], {
      Date,
      did: () => times.push(phase),
      log: () => {},
      useOwn: () => {},
      useEffect: (run: () => void) => later.push(run),
      useRef: () => ({current: null}),
      useState: () => [0, () => {}],
      h: (_: unknown, own: any) => own?.onClick && later.push(own.onClick),
    });
    functions[0]({a, p: {n: 0}});
    phase = 'after';
    for (const run of later) run();
    return times;
  });

/** What the Rules of React and the docs of each validation say. */
const isWrong = (act: Act, place: Place): boolean => {
  const times = observe(act, place);
  const isInRender = times.flat().includes('in');
  // A change of props is wrong at any time, and a hook has to be in the component itself.
  if (act === 'changeProp') return true;
  if (act === 'callHook') return place !== 'render';
  // A variable of the component belongs to the render.
  if (act === 'assignLocal') return times.flat().includes('after');
  // An effect may change a state later, and here it does so at once.
  if (act === 'setStateInEffect')
    return /effect/.test(place) || (isInRender && times.every(own => own.includes('in')));
  // A state may change in a render when a condition ends the loop that this makes.
  if (act === 'setState') return times.every(own => own.includes('in'));
  return isInRender;
};

/** A value of `useMemo`, with the parts of the props that it reads. */
export const values = {
  a: `[a]`,
  both: `[a, b]`,
  part: `[p.n]`,
  inBranch: `a ? [b] : [0]`,
  inFunction: `[1].map(own => own + a)`,
} as const;
const reads: Readonly<Record<keyof typeof values, ReadonlyArray<string>>> = {
  a: ['a'],
  both: ['a', 'b'],
  part: ['p.n'],
  inBranch: ['a', 'b'],
  inFunction: ['a'],
};

/** The compiler reports a component exactly when it breaks a rule. */
export const checkPlace = (act: Act, place: Place) => {
  const {skipped} = compile(makeText(act, place), {
    compilationMode: 'all',
    // The rule for effects is one of ESLint only.
    outputMode: act === 'setStateInEffect' ? 'lint' : 'client',
    environment: {
      validateRefAccessDuringRender: true,
      validateNoSetStateInRender: true,
      validateNoImpureFunctionsInRender: true,
      validateNoSetStateInEffects: act === 'setStateInEffect',
    },
  });
  const expected = isWrong(act, place);
  check(expected || skipped.length === 0, `takes ${act} in ${place}, not ${skipped[0]}`);
  check(!expected || skipped.length > 0, `reports ${act} in ${place}`);
  check(
    !expected || act !== 'assignLocal' || /^Cannot reassign variable/.test(skipped[0]),
    `says what is wrong with ${act} in ${place}, not ${skipped[0]}`,
  );
};

/** Dependencies of it. */
export const lists = ['', 'a', 'b', 'a, b', 'p.n', 'p', 'p.n, a'] as const;

/** The compiler reports a `useMemo` with a dependency that is missing or that nothing reads. */
export const checkDependencies = (value: keyof typeof values, deps: (typeof lists)[number]) => {
  const {skipped} = compile(
    `import {useMemo} from 'react';
    export function Component({a, b, p}) {
      const own = useMemo(() => ${values[value]}, [${deps}]);
      return <p y={own} />;
    }`,
    {compilationMode: 'all'},
  );
  const listed = deps === '' ? [] : deps.split(', ');
  // `p` is enough for `p.n`.
  const covers = (one: string, two: string) => one === two || two.startsWith(`${one}.`);
  const isRight =
    reads[value].every(own => listed.some(one => covers(one, own))) &&
    listed.every(one => reads[value].some(own => covers(one, own)));
  check(isRight === (skipped.length === 0), `${value} with [${deps}]: ${skipped[0]}`);
};

/** For each of the other rules a body that breaks it, and one next to it that doesn't. */
export const pairs = {
  memoWithParameter: [
    `const own = useMemo(one => [one], []); return <p y={own} />;`,
    `const own = useMemo(() => [1], []); return <p y={own} />;`,
  ],
  memoAcrossHook: [
    `const list = []; useOwn(); list.push(a); const own = useMemo(() => [list], [list]); return <p y={own} />;`,
    `const list = []; useOwn(); const own = useMemo(() => [list, a], [list, a]); return <p y={own} />;`,
  ],
  capitalizedCall: [`return <p y={Make(a)} />;`, `return <p y={make(a)} />;`],
  elementInTry: [
    `let own; try { own = <p />; } catch { own = null; } return own;`,
    `let own; try { own = make(a); } catch { own = null; } return <p y={own} />;`,
  ],
  componentInRender: [
    `const Own = make(a); return <Own />;`,
    `const own = make(a); return <p y={own} />;`,
  ],
  changingFunctionAsProp: [
    `const seen = new Map(); const add = () => { seen.set(a, 1); }; return <p onClick={add} />;`,
    `const seen = new Map(); const has = () => seen.has(a); return <p onClick={has} />;`,
  ],
  derivedStateInLint: [
    `const [own, set] = useState(0); useEffect(() => { set(a + b); }, [a, b]); return <p y={own} />;`,
    `const [own, set] = useState(0); useEffect(() => { set(a + b); }, [a, b]); return <p y={own} onClick={() => set(0)} />;`,
  ],
  derivedState: [
    `const [own, set] = useState(0); useEffect(() => { set(a + b); }, [a, b]); return <p y={own} />;`,
    `const [own, set] = useState(0); useEffect(() => { log(a + b); }, [a, b]); return <p y={own} />;`,
  ],
  memoWithPromise: [
    `const own = useMemo(async () => [a], [a]); return <p y={own} />;`,
    `const own = useMemo(() => [a], [a]); return <p y={own} />;`,
  ],
  memoWithoutValue: [
    `const own = useMemo(() => { log(a); }, [a]); return <p y={own} />;`,
    `const own = useMemo(() => { log(a); return 1; }, [a]); return <p y={own} />;`,
  ],
  memoOfChangedValue: [
    `const list = []; const own = useMemo(() => [list], [list]); list.push(a); return <p y={own} />;`,
    `const list = []; list.push(a); const own = useMemo(() => [list], [list]); return <p y={own} />;`,
  ],
} as const;

/** The compiler reports the body that breaks a rule, and not the other one. */
export const checkPair = (rule: keyof typeof pairs, isWrong: boolean) => {
  const {skipped} = compile(
    `import {useEffect, useMemo, useState} from 'react';
    import {log, make, Make, useOwn} from './own';
    export function Component({a, b}) { ${pairs[rule][isWrong ? 0 : 1]} }`,
    {
      compilationMode: 'all',
      outputMode: ['elementInTry', 'componentInRender', 'derivedStateInLint'].includes(rule)
        ? 'lint'
        : 'client',
      environment: {
        validateNoCapitalizedCalls: [],
        validateNoJSXInTryStatements: true,
        validateStaticComponents: true,
        validateNoDerivedComputationsInEffects: rule === 'derivedState',
        validateNoDerivedComputationsInEffects_exp: rule === 'derivedStateInLint',
      },
    },
  );
  check(skipped.length > 0 === isWrong, `${rule}, ${isWrong ? 'wrong' : 'right'}: ${skipped[0]}`);
};
