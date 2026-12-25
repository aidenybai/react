/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * `node specs/compiler/fuzz.ts [seed] [seconds]` runs the compiler's checks on more than tla-ts has
 * time for, in Node:
 * - the small `zod` of `host/` reads the options as the package does
 * - the validations report what is wrong in 129 components, and nothing else
 * - every component of `programs.ts` and of a small grammar keeps its behavior, and `interpret` of `src/`
 *   gives what Node gives
 * - every change in a random graph of effects is in a range, except for the bugs that `Ranges.tla.ts`
 *   leaves out
 * - random components that follow the Rules of React keep their behavior
 *
 * It exits with 1 when one of the first five fails. Random components find the bugs in `repros/bugs`
 * again and again, so it takes the parts out of a component that make no difference, and prints
 * the rest for a person to read. The same seed gives the same components.
 */
import * as babel from '@babel/core';
import {parse} from '@babel/parser';
import {createRequire} from 'node:module';
import {parsePluginOptions as readSmall} from '../../.source/compiler-program/compiler/packages/babel-plugin-react-compiler/src/Entrypoint/Options.js';
import {inferMutationAliasingRanges} from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/Inference/InferMutationAliasingRanges.js';
import {parsePluginOptions as readFull} from '../../.source/compiler/compiler/packages/babel-plugin-react-compiler/src/Entrypoint/Options.js';
import {compile, load, read} from '../../src/compiler-program.ts';
import {getMisses, type Block, type Effect} from './effects.ts';
import {control, functions, hooks, paths, prepare, show} from './programs.ts';
import {
  acts,
  checkDependencies,
  checkPair,
  checkPlace,
  lists,
  pairs,
  places,
  values,
} from './validations.ts';

const [seed = 1, seconds = 20] = process.argv.slice(2).map(Number);

/** The same numbers for the same seed (mulberry32). */
const makeRandom = (start: number) => {
  let state = start | 0;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
  const below = (count: number) => Math.floor(next() * count);
  const pick = <T>(list: ReadonlyArray<T>): T => list[below(list.length)];
  return {below, pick};
};
type Random = ReturnType<typeof makeRandom>;

let isWrong = false;
const report = (name: string, count: number, wrong: ReadonlyArray<string>) => {
  console.log(`${name}: ${count}, ${wrong.length} wrong`);
  for (const own of wrong.slice(0, 5)) console.log(`  ${own}`);
  isWrong ||= wrong.length > 0;
};

const checkOptions = () => {
  const all: ReadonlyArray<object> = [
    {},
    {target: '18'},
    {target: '20'},
    {target: 19},
    {target: {kind: 'donotuse_meta_internal', runtimeModule: 'own'}},
    {target: {kind: 'own'}},
    {compilationMode: 'all'},
    {compilationMode: 'some'},
    {panicThreshold: 'critical_errors'},
    {panicThreshold: 1},
    {gating: {source: 'own', importSpecifierName: 'isOn'}},
    {gating: {source: 'own'}},
    {gating: null},
    {dynamicGating: {source: 'own'}},
    {dynamicGating: {}},
    {noEmit: true, flowSuppressions: false, enableReanimatedCheck: false},
    {environment: {enableJsxOutlining: true}},
    {environment: {validateHooksUsage: 'yes'}},
    {environment: {customHooks: {useOwn: {effectKind: 'read', valueKind: 'frozen'}}}},
    {environment: {customMacros: ['own', 'other.*']}},
    {environment: {notAnOption: true}},
    {notAnOption: true},
    {sources: ['src']},
    {eslintSuppressionRules: ['own']},
  ];
  const read = (run: (own: any) => unknown, options: object) => {
    try {
      return JSON.stringify(run(options), (_, own) =>
        own instanceof Map ? [...own] : typeof own === 'function' ? 'function' : own,
      );
    } catch {
      return 'throws';
    }
  };
  const wrong = all.filter(own => read(readSmall as any, own) !== read(readFull as any, own));
  report(
    'options',
    all.length,
    wrong.map(own => JSON.stringify(own)),
  );
};

const requireBabel = createRequire(import.meta.url);
const jsx = requireBabel('@babel/plugin-transform-react-jsx').default;
/** Runs a component in Node, without the compiler. */
const loadInNode = (text: string, globals: Readonly<Record<string, unknown>>) => {
  const {code} = babel.transformSync(text, {
    babelrc: false,
    configFile: false,
    filename: 'Component.jsx',
    parserOpts: {plugins: ['jsx']},
    plugins: [[jsx, {runtime: 'classic', pragma: 'h', pragmaFrag: '""', useBuiltIns: true}]],
  })!;
  const script = code!.replaceAll(/^import .*$/gm, '').replaceAll(/^export /gm, '');
  return new Function(...Object.keys(globals), `"use strict";\n${script}\nreturn Component;`)(
    ...Object.values(globals),
  );
};
const h = (type: unknown, own: object | null, ...children: Array<unknown>) => ({
  type,
  ...own,
  children,
});

/** A value with three starts, two changes and five uses. */
const grammar = (() => {
  const starts = ['[a]', 'wrap(a).own', 'a ? [b] : []'];
  const changes = [
    '',
    'x.push(b);',
    'if (b) x.push(a);',
    'if (b) x = [b];',
    'for (const item of LIST) x.push(item);',
    'for (const item of LIST) { if (a) break; x = [...x, item]; }',
    'const y = x; y.push(1);',
    'const add = item => { x.push(item); }; add(a);',
    'if (a) return <p y={x} />;',
    'switch (a) { case 0: x.push(2); case 1: x.push(3); }',
    'try { check(b); x.push(4); } catch { x.push(5); }',
  ];
  const results = [
    '<p y={x} />',
    '<p y={x.length} z={b} />',
    '<p y={() => x} z={{a}} />',
    '<p y={x.map(item => item + a)} />',
    '<><p y={x} />{b && <q />}</>',
  ];
  return starts.flatMap(start =>
    changes.flatMap(first =>
      changes.flatMap(second =>
        results.map(result => `let x = ${start}; { ${first} } { ${second} } return ${result};`),
      ),
    ),
  );
})();

const checkGrammar = () => {
  const globals = {
    h,
    LIST: [7, 8],
    wrap: (own: unknown) => ({own: [own]}),
    check: (own: unknown) => {
      if (own) throw new Error('thrown');
    },
  };
  const props = [0, 1].flatMap(a => [0, 1].map(b => ({a, b})));
  const walk = props.flatMap(one => props.flatMap(two => [one, two, one]));
  const wrong: Array<string> = [];
  for (const body of grammar) {
    const text = `export function Component({a, b}) { ${body} }`;
    const {program, skipped} = compile(text, {compilationMode: 'all'});
    const run = load(program, ['Component'], globals).functions[0];
    const original = load(read(text).program, ['Component'], globals).functions[0];
    const inNode = loadInNode(text, globals);
    const isSame = walk.every(own => {
      const expected = show(inNode(own));
      return show(run(own)) === expected && show(original(own)) === expected;
    });
    if (skipped.length > 0 || !isSame) wrong.push(body);
  }
  report('components of the grammar', grammar.length, wrong);
};

const checkValidations = () => {
  const wrong: Array<string> = [];
  let count = 0;
  const attempt = (run: () => void) => {
    count++;
    try {
      run();
    } catch (error) {
      wrong.push((error as Error).message);
    }
  };
  const getKeys = <T extends object>(own: T) => Object.keys(own) as Array<keyof T>;
  for (const act of getKeys(acts)) {
    for (const place of getKeys(places)) attempt(() => checkPlace(act, place));
  }
  for (const value of getKeys(values)) {
    for (const deps of lists) attempt(() => checkDependencies(value, deps));
  }
  for (const rule of getKeys(pairs)) {
    for (const isWrongOne of [true, false]) attempt(() => checkPair(rule, isWrongOne));
  }
  report('validations', count, wrong);
};

const checkPrograms = () => {
  const bits = [0, 1].flatMap(a => [0, 1].map(b => ({a, b})));
  const parts = [null, {n: null}, {n: {m: [1]}}].flatMap(a => [0, 1].map(b => ({a, b})));
  const unkept = ['HookAfterChange', 'HookBetween', 'HookInRange', 'HookAndLoop', 'UseInBranch'];
  const wrong: Array<string> = [];
  let count = 0;
  const runAll = (programs: Readonly<Record<string, string>>, props: typeof parts) => {
    const names = Object.keys(programs);
    for (const name of names) {
      count++;
      const {step, getProblem} = prepare(programs, [name], props, {length: 3, unkept});
      step();
      if (getProblem() !== '') wrong.push(getProblem());
    }
  };
  runAll(control, bits as any);
  runAll(functions, bits as any);
  runAll(paths, parts);
  runAll(hooks, bits as any);
  report('components', count, wrong);
};

/** The blocks of a function as `[before, next]`. A block with an edge back to it starts a loop. */
const shapes: ReadonlyArray<ReadonlyArray<readonly [Array<number>, Array<number>]>> = [
  [[[], []]],
  [
    [[], [1, 2]],
    [[0], [2]],
    [[1, 0], []],
  ],
  [
    [[], [1, 2]],
    [[0], [3]],
    [[0], [3]],
    [[1, 2], []],
  ],
  [
    [[], [1, 4]],
    [[0], [2, 3]],
    [[1], [3]],
    [[2, 1], [4]],
    [[3, 0], []],
  ],
  [
    [[], [1]],
    [
      [2, 0],
      [2, 3],
    ],
    [[1], [1]],
    [[1], []],
  ],
  [
    [[], [1]],
    [
      [4, 0],
      [2, 5],
    ],
    [[1], [3, 4]],
    [[2], [4]],
    [[3, 2], [1]],
    [[1], []],
  ],
];
const dominators = [
  [[]],
  [[], [0], [0]],
  [[], [0], [0], [0]],
  [[], [0], [0, 1], [0, 1], [0]],
].concat([
  [[], [0], [0, 1], [0, 1]],
  [[], [0], [0, 1], [0, 1, 2], [0, 1, 2], [0, 1]],
]);

const makeGraph = ({below, pick}: Random): ReadonlyArray<Block> => {
  const shape = below(shapes.length);
  const made: Array<Array<number>> = [];
  const phis: Array<{into: number; from: Array<number>; block: number}> = [];
  let version = 0;
  const program = shapes[shape].map(([before, next], index) => {
    const known = dominators[shape][index].flatMap(own => made[own]);
    const own: Array<number> = [];
    const isMerge = before.length > 1;
    const count = isMerge ? below(3) : 0;
    const added = Array.from({length: count}, () => ({into: version++, from: [], block: index}));
    phis.push(...added);
    own.push(...added.map(phi => phi.into));
    const phiSet = new Set(phis.map(phi => phi.into));
    const effects: Array<Effect> = [];
    const amount = index === 0 ? 2 + below(3) : below(4);
    for (let step = 0; step < amount; step++) {
      const all = [...known, ...own];
      const kind = pick([
        'create',
        'assign',
        'maybeAlias',
        'part',
        'capture',
        'mutate',
        'mutateAll',
      ] as const);
      const plain = all.filter(one => !phiSet.has(one));
      if (kind === 'create' || all.length === 0) {
        own.push(version);
        effects.push(['create', version++]);
      } else if (kind === 'mutate' || kind === 'mutateAll') effects.push([kind, pick(all)]);
      else if (kind === 'capture') {
        // The function loads the variable of a phi before it uses it.
        if (plain.length > 0) effects.push([kind, pick(plain), pick(all)]);
      } else {
        effects.push([kind, version, pick(all)]);
        own.push(version++);
      }
    }
    made.push(own);
    return {before, next, phis: added, effects};
  });
  for (const {from, block} of phis) {
    for (const before of program[block].before) {
      from.push(pick([...dominators[shape][before], before].flatMap(own => made[own])));
    }
  }
  return program;
};

const checkGraphs = (random: Random, end: number) => {
  const wrong: Array<string> = [];
  let count = 0;
  for (; Date.now() < end; count++) {
    const program = makeGraph(random);
    const misses = getMisses(program, inferMutationAliasingRanges as any);
    if (misses.some(own => !own.isAmbiguous && !own.isLate && !own.isUnsorted)) {
      wrong.push(JSON.stringify(program));
    }
  }
  report(
    'graphs of effects',
    count,
    wrong.sort((one, two) => one.length - two.length),
  );
};

/**
 * Writes the body of a component. `capture(() => x, () => [x])` is a function with the names that it
 * uses: without the compiler, a function that is frozen freezes what it uses too.
 */
const makeBody = ({below, pick}: Random): string => {
  let count = 0;
  /** Whether every render comes here, so that a hook may stand here. */
  let isSure = true;
  const variables: Array<{name: string; type: 'bit' | 'list' | 'box'; isLet: boolean}> = [
    {name: 'a', type: 'bit', isLet: false},
    {name: 'b', type: 'bit', isLet: false},
  ];
  const find = (type: string) => variables.filter(own => own.type === type).map(own => own.name);
  const bit = (depth: number): string =>
    pick([
      () => pick(find('bit')),
      () => pick(find('bit')),
      () => pick(['0', '1', '2']),
      () => (depth > 0 ? `${list(depth - 1)}.length` : 'a'),
      () => (depth > 0 ? `${box(depth - 1)}.n` : 'b'),
      () => (depth > 0 ? `(${bit(depth - 1)} + ${bit(depth - 1)})` : 'a'),
      () => (depth > 0 ? `(${bit(depth - 1)} ? ${bit(depth - 1)} : ${bit(depth - 1)})` : 'b'),
      () => `p?.n`,
    ])();
  const list = (depth: number): string =>
    pick([
      () => pick([...find('list'), '[a]']),
      () => pick([...find('list'), '[b]']),
      () => `[${depth > 0 ? value(depth - 1) : 'b'}]`,
      () => (depth > 0 ? `[...${list(depth - 1)}, ${bit(depth - 1)}]` : '[]'),
      () => (depth > 0 ? `${list(depth - 1)}.map(own => own)` : '[]'),
    ])();
  const box = (depth: number): string =>
    pick([
      () => pick([...find('box'), '{n: a}']),
      () => pick([...find('box'), '{n: b, own: []}']),
      () => `{n: ${depth > 0 ? bit(depth - 1) : 'a'}, own: ${depth > 0 ? value(depth - 1) : '[]'}}`,
      () => (depth > 0 ? `{...${box(depth - 1)}}` : '{n: 0}'),
    ])();
  const value = (depth: number): string => pick([bit, list, box])(depth);
  const element = () =>
    `<p x={${value(1)}} y={${value(1)}}>${pick([
      '',
      `{${value(1)}}`,
      `{${bit(1)} ? <q /> : null}`,
    ])}</p>`;
  const define = (): string => {
    const type = pick(['bit', 'list', 'box'] as const);
    const isLet = below(2) === 0;
    const own = {bit, list, box}[type](2);
    const name = `v${count++}`;
    variables.push({name, type, isLet});
    return `${isLet ? 'let' : 'const'} ${name} = ${own};`;
  };
  const block = (depth: number, isLoop: boolean): string => {
    const size = variables.length;
    const own = Array.from({length: 1 + below(3)}, () => statement(depth, isLoop)).join(' ');
    variables.length = size;
    return `{ ${own} }`;
  };
  const statement = (depth: number, isLoop: boolean): string =>
    pick<() => string>([
      define,
      define,
      () => `${list(0)}.push(${value(1)});`,
      () => `(${box(0)}).n = ${bit(1)};`,
      () => `(${box(0)}).own = ${value(1)};`,
      () => {
        const target = pick(variables);
        return target.isLet ? `${target.name} = ${{bit, list, box}[target.type](1)};` : define();
      },
      () => (depth > 0 ? `if (${bit(1)}) ${block(depth - 1, isLoop)}` : define()),
      () =>
        depth > 0
          ? `if (${bit(1)}) ${block(depth - 1, isLoop)} else ${block(depth - 1, isLoop)}`
          : define(),
      () => (depth > 0 ? `for (const item of LIST) ${block(depth - 1, true)}` : define()),
      () => (isLoop ? `if (${bit(1)}) ${pick(['break', 'continue'])};` : define()),
      () => {
        isSure = false;
        return `if (${bit(1)}) return ${element()};`;
      },
      () =>
        depth > 0
          ? `switch (${bit(1)}) { case 0: ${block(depth - 1, isLoop)} case 1: ${block(
              depth - 1,
              isLoop,
            )} break; default: ${block(depth - 1, isLoop)} }`
          : define(),
      () => {
        const text = value(1);
        const names = variables
          .map(own => own.name)
          .filter(own => text.match(/\w+/g)?.includes(own));
        const name = `v${count++}`;
        return `const ${name} = capture(() => (${text}), () => [${names.join(', ')}]); ${pick([
          `${name}();`,
          `same(${name});`,
          `${isSure && depth === 2 ? 'useOwn' : 'same'}(${name});`,
        ])}`;
      },
    ])();
  const statements = Array.from({length: 3 + below(7)}, () => statement(2, false));
  return `${statements.join(' ')} return ${element()};`;
};

const freeze = (value: unknown, seen = new Set<unknown>()): unknown => {
  if ((typeof value !== 'object' && typeof value !== 'function') || value === null) return value;
  if (seen.has(value)) return value;
  seen.add(value);
  for (const own of uses.get(value)?.() ?? []) freeze(own, seen);
  if (typeof value === 'object') for (const own of Object.values(value)) freeze(own, seen);
  return Object.freeze(value);
};
const uses = new WeakMap<object, () => ReadonlyArray<unknown>>();

/** What a component does with some props in a row, or why it isn't one to look at. */
const renderAll = (
  {functions}: {functions: ReadonlyArray<(props: any) => unknown>},
  isFrozen: boolean,
): ReadonlyArray<string> | 'breaks the rules' => {
  const props = [
    {a: 0, b: 0, p: null},
    {a: 1, b: 0, p: null},
    {a: 1, b: 1, p: {n: 1}},
    {a: 0, b: 1, p: {n: 1}},
    {a: 0, b: 0, p: {n: 2}},
    {a: 0, b: 0, p: null},
  ];
  const shown: Array<string> = [];
  for (const own of [...props, ...props.toReversed()]) {
    try {
      const result = functions[0](isFrozen ? freeze(own) : own);
      shown.push(show(isFrozen ? freeze(result) : result));
    } catch (error) {
      if (isFrozen && /read only|not extensible|read-only/.test((error as Error).message)) {
        return 'breaks the rules';
      }
      // The compiler renames variables, so the text may be another.
      shown.push(error instanceof ReferenceError ? 'has an unknown name' : 'throws');
    }
  }
  return shown;
};

const makeScope = (isFrozen: boolean) => ({
  LIST: Object.freeze([7, 8]),
  same: (own: unknown) => own,
  useOwn: (own: unknown) => (isFrozen ? freeze(own) : own),
  capture: (own: unknown, used: () => ReadonlyArray<unknown>) => {
    if (typeof own === 'function') uses.set(own, used);
    return own;
  },
  ...(isFrozen && {
    h: (type: unknown, own: object | null, ...children: Array<unknown>) =>
      freeze({type, ...own, children}),
  }),
});
const wrap = (body: string) =>
  `import {LIST, same, useOwn} from './shared';\nexport function Component({a, b, p}) { ${body} }`;
/** The component that the compiler gets. */
const getText = (body: string) =>
  wrap(body.replaceAll('capture(', '').replaceAll(/, \(\) => \[[\w, ]*\]\)/g, ''));

const judge = (body: string): string => {
  const own = renderAll(load(read(wrap(body)).program, ['Component'], makeScope(true)), true);
  if (own === 'breaks the rules') return own;
  if (own.includes('has an unknown name') || /capture/.test(getText(body)))
    return 'is no component';
  const {program, skipped} = compile(getText(body), {compilationMode: 'all'});
  if (skipped.length > 0) return `skipped: ${skipped[0].slice(0, 100)}`;
  const compiled = renderAll(load(program, ['Component'], makeScope(false)), false);
  if (String(compiled) === String(own)) return 'same';
  // The compiler drops an expression that nothing uses, also when it would throw.
  return own.includes('throws') ? 'throws no more' : 'different';
};

/** Takes statements and parts of expressions out for as long as the component is judged the same. */
const shrink = (body: string, kind: string): string => {
  const before = wrap('').length - 2;
  const getParts = (node: any): Array<readonly [number, number, ReadonlyArray<string>]> => {
    if (Array.isArray(node)) return node.flatMap(getParts);
    if (node === null || typeof node !== 'object') return [];
    const inner = Object.keys(node)
      .filter(key => key !== 'loc' && key !== 'extra')
      .flatMap(key => getParts(node[key]));
    if (typeof node.type !== 'string' || node.start < before) return inner;
    const children = ['consequent', 'body', 'left', 'right', 'init', 'object', 'argument', 'test']
      .map(key => node[key])
      .filter(own => typeof own?.type === 'string')
      .map(own => body.slice(own.start - before, own.end - before));
    const own = /Statement|Declaration$/.test(node.type)
      ? ['', ...children]
      : /Expression$/.test(node.type)
      ? ['a', '0', ...children]
      : /^(SwitchCase|SpreadElement|ObjectProperty|JSXAttribute|VariableDeclarator)$/.test(
          node.type,
        )
      ? ['']
      : [];
    return [[node.start - before, node.end - before, own], ...inner];
  };
  for (const [start, end, texts] of getParts(
    parse(wrap(body), {plugins: ['jsx'], sourceType: 'module'}).program,
  )) {
    for (const text of texts) {
      const next = body.slice(0, start) + text + body.slice(end);
      if (next.length >= body.length) continue;
      try {
        if (judge(next) === kind) return shrink(next, kind);
      } catch {
        // The text isn't a program anymore.
      }
    }
  }
  return body;
};

const checkComponents = (random: Random, end: number) => {
  const shortest = new Map<string, string>();
  const counts = new Map<string, number>();
  while (Date.now() < end) {
    const body = makeBody(random);
    const kind = judge(body);
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
    if (/^(same|breaks the rules|throws no more)$/.test(kind)) continue;
    const small = shrink(body, kind);
    if ((shortest.get(kind)?.length ?? Infinity) > small.length) shortest.set(kind, small);
    if (kind === 'different') console.log(`  ${getText(small).split('\n')[1]}`);
  }
  console.log('random components:');
  for (const [kind, count] of counts) {
    const text = shortest.get(kind);
    console.log(
      `  ${count} ${kind}${text === undefined ? '' : `: ${getText(text).split('\n')[1]}`}`,
    );
  }
};

checkOptions();
checkValidations();
checkPrograms();
checkGrammar();
checkGraphs(makeRandom(seed), Date.now() + seconds * 400);
checkComponents(makeRandom(seed), Date.now() + seconds * 600);
process.exitCode = isWrong ? 1 : 0;
