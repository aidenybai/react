/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * Checks `react-refresh/babel` in plain Node: `node src/devtools-babel-plugin.ts`.
 * It is no `*.tla.ts` because tla-ts can't load Babel. It transforms a module for
 * every value of the parameters of its laws, and exits with 1 on a failure. The
 * module gets functions in place of the runtime that note what it reports.
 */
import {createRequire} from 'node:module';
import plugin from '../.source/devtools/packages/react-refresh/src/ReactFreshBabelPlugin.js';
import {check} from './World.ts';

const {transformSync} = createRequire(import.meta.url)('@babel/core');

const bodies = {
  none: '',
  state: "const [text, setText] = useState('a');",
  other: "const [text, setText] = useState('b');",
  renamed: "const [label, setLabel] = useState('a');",
  custom: 'const value = useCustom();',
  both: 'const value = useCustom(); useEffect(() => {}, []);',
  member: 'const value = Hooks.useValue();',
  unknown: 'const value = useGlobal();',
} as const;
type Body = keyof typeof bodies;
const usesHooks = (body: Body) => body !== 'none';

const forms = {
  declaration: (body: string) => `function Text(props) {${body} return 'text';}`,
  arrow: (body: string) => `const Text = (props) => {${body} return 'text';};`,
  function: (body: string) => `const Text = function (props) {${body} return 'text';};`,
  named: (body: string) => `const Text = function Inner(props) {${body} return 'text';};`,
  memo: (body: string) => `const Text = memo((props) => {${body} return 'text';});`,
  forwardRef: (body: string) =>
    `const Text = memo(forwardRef(function (props, ref) {${body} return 'text';}));`,
} as const;
type Form = keyof typeof forms;

/** Where a module can make a component. Cases and static blocks are left out: see repros/bugs/devtools-refresh-switch.ts. */
const places = {
  module: (code: string) => code,
  exported: (code: string) => `export ${code}`,
  block: (code: string) => `{${code}}`,
  condition: (code: string) => `if (yes) {${code}} else {}`,
  loop: (code: string) => `for (const item of [1]) {${code}}`,
  try: (code: string) => `try {${code}} finally {}`,
  function: (code: string) => `function create() {${code}}\ncreate();`,
  arrow: (code: string) => `const create = () => {${code}};\ncreate();`,
  component: (code: string) => `function Outer() {${code}\nreturn null;}\nOuter();`,
  method: (code: string) => `({create() {${code}}}).create();`,
} as const;
type Place = keyof typeof places;

interface Signature {
  readonly type: any;
  readonly key: string;
  readonly forceReset: boolean;
  readonly getCustomHooks: (() => Array<unknown>) | undefined;
  renders: number;
}

interface Result {
  readonly components: Array<any>;
  readonly signatures: Array<Signature>;
  readonly registered: Map<string, unknown>;
  readonly useCustom: unknown;
}

const prefix = `
const {useState, useEffect, memo, forwardRef, Hooks, yes, components} = $;
function useCustom() { return 1; }
$.useCustom = useCustom;
`;

const run = (source: string, isTransformed: boolean): Result => {
  const code = isTransformed
    ? transformSync(prefix + source, {
        babelrc: false,
        configFile: false,
        plugins: [[plugin, {skipEnvCheck: true}]],
      }).code
    : prefix + source;
  const components: Array<any> = [];
  const signatures: Array<Signature> = [];
  const registered = new Map<string, unknown>();
  const createSignature = () => {
    let signature: Signature | undefined;
    return (type?: any, key?: any, forceReset?: any, getCustomHooks?: any) => {
      if (type === undefined) {
        if (signature !== undefined) signature.renders++;
        return undefined;
      }
      if (signature === undefined) {
        signature = {type, key, forceReset: forceReset === true, getCustomHooks, renders: 0};
        signatures.push(signature);
      }
      return type;
    };
  };
  const scope: any = {
    components,
    useState: (value: unknown) => [value, () => {}],
    useEffect: () => {},
    memo: (type: unknown) => ({type}),
    forwardRef: (render: unknown) => ({render}),
    Hooks: {useValue: () => 1},
    yes: true,
  };
  new Function('$', '$RefreshSig$', '$RefreshReg$', 'useGlobal', code.replaceAll('export ', ''))(
    scope,
    createSignature,
    (type: unknown, id: string) => {
      registered.set(id, type);
    },
    () => 1,
  );
  return {components, signatures, registered, useCustom: scope.useCustom};
};

const unwrap = (type: any): any =>
  typeof type === 'function' ? type : unwrap(type.type ?? type.render);
const createModule = (place: Place, form: Form, body: Body, isTwice: boolean) =>
  places[place](
    `${forms[form](bodies[body])}\ncomponents.push(Text);${
      isTwice ? 'components.push(Text);' : ''
    }`,
  );

/**
 * The module makes the same components, and they render the same. The name `_c` of
 * a function without a name is in repros/undecided/devtools-refresh-name.ts.
 */
const keepsModules = (place: Place, form: Form, body: Body) => {
  const source = createModule(place, form, body, true);
  const plain = run(source, false).components;
  const transformed = run(source, true).components;
  check(plain.length === 2 && transformed.length === 2, `${transformed.length} components`);
  check(transformed[0] === transformed[1], 'the component is another one');
  check(
    unwrap(transformed[0])({}) === unwrap(plain[0])({}) &&
      unwrap(transformed[0]).name.replace(/^_c$/, '') === unwrap(plain[0]).name,
    `${unwrap(plain[0]).name} is ${unwrap(transformed[0]).name}`,
  );
};

/** A component with Hooks has one signature, for the function itself, which each render reaches. */
const signsComponents = (place: Place, form: Form, body: Body) => {
  const {components, signatures, useCustom} = run(createModule(place, form, body, false), true);
  const type = unwrap(components[0]);
  const own = signatures.filter(signature => signature.type === type);
  check(own.length === (usesHooks(body) ? 1 : 0), `${own.length} signatures`);
  check(signatures.length === own.length, 'something else has a signature');
  if (!usesHooks(body)) return;
  const before = own[0].renders;
  type({});
  check(own[0].renders === before + 1, 'a render misses its signature');
  const customs = own[0].getCustomHooks?.() ?? [];
  check(own[0].forceReset === (body === 'unknown'), `force reset is ${own[0].forceReset}`);
  if (body === 'custom' || body === 'both')
    check(customs.length === 1 && customs[0] === useCustom, 'the custom Hook is missing');
  if (body === 'member') check(customs.length === 1, 'the Hook of an object is missing');
};

/** The key changes with the Hooks, their order, their first state and the names that they get. */
const comparesKeys = (place: Place, form: Form, before: Body, after: Body) => {
  if (!usesHooks(before) || !usesHooks(after)) return;
  const [first] = run(createModule(place, form, before, false), true).signatures;
  const [second] = run(createModule(place, form, after, false), true).signatures;
  check((first.key === second.key) === (before === after), `${first.key} and ${second.key}`);
};

/** Fast Refresh knows the components of a module by name, and those inside of functions not at all. */
const registers = (place: Place, form: Form, body: Body) => {
  const {components, registered} = run(createModule(place, form, body, false), true);
  const isOnTop = place === 'module' || place === 'exported';
  check(registered.get('Text') === (isOnTop ? components[0] : undefined), 'Text has another type');
  check(registered.has('Outer') === (place === 'component'), 'Outer is missing');
  if (isOnTop && form === 'forwardRef')
    check(
      registered.get('Text$memo$forwardRef') === unwrap(components[0]) &&
        registered.get('Text$memo') === components[0].type,
      `the types inside are ${[...registered.keys()]}`,
    );
};

let calls = 0;
let failures = 0;
const attempt = (name: string, law: () => void, values: ReadonlyArray<string>) => {
  calls++;
  try {
    law();
  } catch (error) {
    failures++;
    process.stdout.write(`${name}(${values.join(', ')}): ${error}\n`);
  }
};
for (const place of Object.keys(places) as Array<Place>)
  for (const form of Object.keys(forms) as Array<Form>)
    for (const body of Object.keys(bodies) as Array<Body>) {
      for (const law of [keepsModules, signsComponents, registers])
        attempt(law.name, () => law(place, form, body), [place, form, body]);
      for (const after of Object.keys(bodies) as Array<Body>)
        attempt('comparesKeys', () => comparesKeys(place, form, body, after), [
          place,
          form,
          body,
          after,
        ]);
    }
process.stdout.write(failures === 0 ? `ok ${calls} modules\n` : `${failures} of ${calls} failed\n`);
process.exit(failures === 0 ? 0 : 1);
