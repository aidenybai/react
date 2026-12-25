// @heap 7500
// @timeout 900
// @mutant babel-plugin-react-compiler/src/Optimization/OutlineJsx.js :: newChildren.push({ ...child }); => ;
// @mutant babel-plugin-react-compiler/src/Optimization/OptimizeForSSR.js :: instr.value = replace; => ;
// @mutant babel-plugin-react-compiler/src/Optimization/OptimizeForSSR.js :: !isKnownEventHandler(tag, prop.name) && prop.name !== 'ref'); => !isKnownEventHandler(tag, prop.name) || prop.name !== 'ref');
// @mutant babel-plugin-react-compiler/src/Transform/NameAnonymousFunctions.js :: node.generatedName = variableName.value; => ;
import {compile, load, read} from '../../src/compiler-program.ts';
import {check} from '../../src/World.ts';
import {show} from './programs.ts';
import {makeWalk} from './walk.ts';

/** What the compiler only does when an option asks for it. */

const EMPTY = Symbol.for('react.memo_cache_sentinel');
let effects = 0;
const scope = {
  LIST: [7, 8],
  init: (own: unknown) => [own],
  log: () => {},
  reduce: (own: unknown) => own,
  useEffect: (run: () => void) => {
    effects++;
    run();
  },
  useOwn: (own: unknown) => own,
  useReducer: (_: unknown, own: unknown, init?: (own: unknown) => unknown) => [
    init === undefined ? own : init(own),
    () => {},
  ],
  useRef: () => ({current: null}),
  useState: (own: unknown) => [own, () => {}],
  // An outlined component is a function next to this one. It renders at once, with a cache of its own.
  _c: (size: number) => new Array(size).fill(EMPTY),
  h: (type: unknown, own: object | null, ...children: ReadonlyArray<unknown>) =>
    typeof type === 'function' ? type(own) : {type, ...own, children},
};

/** Without `key`, which stays outside of an outlined component, and what a server leaves out. */
const getText = (value: unknown, isServer: boolean) =>
  show(
    JSON.parse(
      JSON.stringify(value, (key, own) => {
        if (key === 'key' || (isServer && (key === 'ref' || typeof own === 'function')))
          return undefined;
        return typeof own === 'function' ? [own()] : own;
      }),
    ),
  );

const outlined: Readonly<Record<string, string>> = {
  SameNames: `return <div>{LIST.map(item => <p key={item} x={item}><q x={a} /><b x={b}>{a}</b></p>)}</div>`,
  TextAndFunction: `return <div>{LIST.map(item => <p key={item}>text<q x={() => item + a}> more </q></p>)}</div>`,
  Nested: `return <div>{LIST.map(item => <p key={item}><q><b x={item}>{b}</b></q></p>)}</div>`,
  NotOutlined: `return <div>{LIST.map(item => <p key={item} x={[item, a]} />)}{b}</div>`,
};
const onServer: Readonly<Record<string, string>> = {
  Handler: `const [x, set] = useState(1); const click = () => { set(2); }; return <p ref={useRef(null)} onClick={click}>{x + a}</p>;`,
  State: `const [x] = useState(1); const [y] = useState([a]); return <p x={x} y={y}>{b}</p>;`,
  Reducer: `const [x] = useReducer(reduce, [b]); const [y] = useReducer(reduce, a, init); return <p x={x} y={y} />;`,
  Effect: `const x = [a]; useEffect(() => { log(x); }, [x]); return <p x={x}>{b}</p>;`,
  OtherHook: `const x = useOwn([a]); return <p x={x}>{b}</p>;`,
};
const named: Readonly<Record<string, readonly [body: string, names: ReadonlyArray<string>]>> = {
  Variable: [`const get = () => a; return <p x={get} />;`, ['get']],
  Attribute: [`return <p x={() => a} y={b} />;`, ['<p>.x']],
  Argument: [
    `useOwn(() => a); return <p x={LIST.map(own => own + b)} />;`,
    ['useOwn()', 'LIST.map()'],
  ],
  Inner: [
    `const get = () => [b].map(own => own + a); return <p x={get} />;`,
    ['get', 'get > (anonymous)()'],
  ],
  WithName: [`const get = function own() { return a; }; return <p x={get} />;`, []],
};

const makeModule = (name: string, body: string) =>
  `import {useEffect, useReducer, useRef, useState} from 'react';
  import {LIST, init, log, reduce, useOwn} from './shared';
  function ${name}({a, b}) { ${body} }`;

const rendersTheSame = (name: string, body: string, options: object, isServer = false): any => {
  const text = makeModule(name, body);
  const {program, skipped} = compile(text, {compilationMode: 'all', ...options});
  check(skipped.length === 0, `takes ${name}, not ${skipped[0]}`);
  const [original] = load(read(text).program, [name], scope).functions;
  const [compiled] = load(program, [name], scope).functions;
  for (const props of [
    {a: 0, b: 1},
    {a: 2, b: 0},
  ]) {
    const expected = getText(original(props), isServer);
    effects = 0;
    check(getText(compiled(props), isServer) === expected, `${name} renders the same`);
    check(!isServer || effects === 0, `${name} runs no effect on a server`);
  }
  return program;
};

/** The names in \`{'A[get]': () => …}['A[get]']\`. */
const getNames = (program: unknown): ReadonlyArray<string> => [
  ...new Set(JSON.stringify(program).match(/(?<="value":")\w+\[[^"]+\](?=")/g)),
];

const checkOutlined = (name: string) => {
  const options = {environment: {enableJsxOutlining: true}};
  const program = rendersTheSame(name, outlined[name], options);
  const count = program.body.filter((node: any) => node.type === 'FunctionDeclaration').length;
  check(count === (name === 'NotOutlined' ? 1 : 2), `${name} has a component for each item`);
};
const checkOnServer = (name: string) => {
  const program = rendersTheSame(name, onServer[name], {outputMode: 'ssr'}, true);
  const text = JSON.stringify(program.body.at(-1));
  check(!/"use(State|Reducer|Effect)"|"onClick"/.test(text), `${name} has what a server needs`);
  check(!text.includes('"_c"'), `${name} has no cache on a server`);
};
const checkNamed = (name: string) => {
  const [body, names] = named[name];
  const options = {environment: {enableNameAnonymousFunctions: true}};
  const found = [...getNames(rendersTheSame(name, body, options))].sort().join();
  const expected = names.map(own => `${name}[${own}]`);
  check(found === expected.sort().join(), `${name} has a name for each function`);
};

const lists = [
  Object.keys(outlined).map(name => () => checkOutlined(name)),
  Object.keys(onServer).map(name => () => checkOnServer(name)),
  Object.keys(named).map(name => () => checkNamed(name)),
];
// One of each in turn, so that the first few notice each mutant.
const walk = makeWalk([0, 1, 2, 3, 4].flatMap(index => lists.flatMap(list => list[index] ?? [])));
export const compileTheNext = (_: 1) => walk.step();
/** A component renders the same with each option, and has what the option promises. */
export const keepsItsPromise = () => walk.getProblem() === '';
