// @heap 7500
// @timeout 900
// @mutant babel-plugin-react-compiler/src/Entrypoint/Gating.js :: buildFunctionExpression(compiled), => buildFunctionExpression(fnPath.node),
// @mutant babel-plugin-react-compiler/src/Entrypoint/Program.js :: referencedBeforeDeclaration.add(fn.fn); => ;
// @mutant babel-plugin-react-compiler/src/Entrypoint/Imports.js :: uid = this.scope.generateUid(name); => uid = name;
// @mutant babel-plugin-react-compiler/src/Entrypoint/Program.js :: const functionGating = dynamicGating ?? pass.opts.gating; => const functionGating = pass.opts.gating;
import {compile, load, read} from '../../src/compiler-program.ts';
import {check} from '../../src/World.ts';
import './order.ts';
import {show} from './programs.ts';
import {makeWalk} from './walk.ts';

/** Modules whose compiled functions run only when a function of the app says so. */

const gating = {source: './gate', importSpecifierName: 'isOn'};
const A = `function A({a}) { const x = [a]; return <p x={x} />; }`;

interface Case {
  readonly text: string;
  readonly options: object;
  /** The functions of `./gate` that the module imports. */
  readonly gates: ReadonlyArray<string>;
  readonly skipped?: ReadonlyArray<string>;
}

// Known, and not here: a function that the module exports and uses above its declaration, in the open
// issue 37265 of react/react. A function above it that shows it is
// repros/bugs/compiler-gating-hoisted-call.ts.
const cases: Readonly<Record<string, Case>> = {
  'a declaration': {text: A, options: {gating}, gates: ['isOn']},
  'a declaration that is used above': {
    text: `const M = {type: A}; ${A}`,
    options: {gating},
    gates: ['isOn'],
  },
  'a name that is taken': {
    text: `const _c = 3; const isOn = 4; function A({a}) { const x = [a, _c, isOn]; return <p x={x} />; }`,
    options: {gating},
    gates: ['isOn'],
  },
  'a gate for one function': {
    text: `function A({a}) { 'use memo if(isNew)'; const x = [a]; return <p x={x} />; }`,
    options: {dynamicGating: {source: './gate'}, gating},
    gates: ['isNew'],
  },
  'an exported declaration': {text: `export ${A}`, options: {gating}, gates: ['isOn']},
  'an arrow function': {
    text: `const A = ({a}) => { const x = [a]; return <p x={x} />; };`,
    options: {gating},
    gates: ['isOn'],
  },
  'a second argument': {
    text: `const M = {type: A}; function A({a}, ref) { const x = [a]; return <p x={x} y={ref} />; }`,
    options: {gating},
    gates: ['isOn'],
  },
  'a module that imports from there': {
    text: `import {other} from './gate'; ${A}`,
    options: {gating},
    gates: ['isOn', 'other'],
  },
  'no gate': {text: A, options: {}, gates: []},
  'an older React': {text: A, options: {target: '18'}, gates: []},
  'a gate that is no name': {
    text: `function A({a}) { 'use memo if(is-new)'; const x = [a]; return <p x={x} />; }`,
    options: {dynamicGating: {source: './gate'}},
    gates: [],
    skipped: ['Dynamic gating directive is not a valid JavaScript identifier'],
  },
  'two gates': {
    text: `function A({a}) { 'use memo if(one)'; 'use memo if(two)'; const x = [a]; return <p x={x} />; }`,
    options: {dynamicGating: {source: './gate'}},
    gates: [],
    skipped: ['Multiple dynamic gating directives found'],
  },
};

const RUNTIMES = ['react/compiler-runtime', 'react-compiler-runtime'];

const checkCase = (name: string, {text, options, gates, skipped = []}: Case) => {
  const own = compile(text, options);
  check(own.skipped.join() === skipped.join(), `says why it leaves ${name}`);
  const imports: ReadonlyArray<any> = own.program.body
    .filter((node: any) => node.type === 'ImportDeclaration')
    .flatMap(({source, specifiers}: any) =>
      specifiers.map(({local, imported}: any) => ({
        source: source.value,
        local: local.name,
        imported: imported.name,
      })),
    );
  const isCompiled = skipped.length === 0;
  const runtimes = imports.filter(({source}) => RUNTIMES.includes(source));
  check(runtimes.length === (isCompiled ? 1 : 0), `imports one cache for ${name}`);
  check(
    !isCompiled || runtimes[0].source === RUNTIMES['target' in options ? 1 : 0],
    `imports the cache of the right React for ${name}`,
  );
  const imported = imports.filter(({source}) => source === './gate').map(own => own.imported);
  check([...imported].sort().join() === [...gates].sort().join(), `imports the gate for ${name}`);

  const [original] = load(read(text).program, ['A'], {_c: 3, isOn: 4}).functions;
  for (const isOn of [true, false]) {
    let caches = 0;
    let cache: Array<unknown> | undefined;
    const scope: Record<string, unknown> = {};
    for (const {source, local} of imports) {
      scope[local] = RUNTIMES.includes(source)
        ? (size: number) => {
            caches++;
            return (cache ??= new Array(size).fill(Symbol.for('react.memo_cache_sentinel')));
          }
        : () => isOn;
    }
    const [compiled] = load(own.program, ['A'], scope).functions as ReadonlyArray<any>;
    for (const a of [1, 1, 2]) {
      check(
        show(compiled({a}, 'ref')) === show((original as any)({a}, 'ref')),
        `renders the same for ${name}`,
      );
    }
    const isMemoized = isCompiled && (isOn || gates.length === 0);
    check(caches === (isMemoized ? 3 : 0), `asks the gate for ${name}`);
  }
};

const walk = makeWalk(
  Object.entries(cases).map(
    ([name, own]) =>
      () =>
        checkCase(name, own),
  ),
);
export const compileTheNext = (_: 1) => walk.step();
/** A module gives the same with its gate open and shut, and only uses the cache when it is open. */
export const asksTheGate = () => walk.getProblem() === '';
