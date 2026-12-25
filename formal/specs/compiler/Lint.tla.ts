// @heap 7500
// @timeout 900
// @mutant eslint-plugin-react-hooks/src/shared/RunReactCompiler.js :: entry.sourceCode === sourceCode.text && => true &&
// @mutant eslint-plugin-react-hooks/src/shared/ReactCompiler.js :: if (detail.category === rule.category) { => if (detail.category !== rule.category) {
// @mutant eslint-plugin-react-hooks/src/shared/ReactCompiler.js :: commentNode.line === nodeLoc.start.line - 1) => commentNode.line === nodeLoc.start.line)
// @mutant babel-plugin-react-compiler/src/Babel/BabelPlugin.js :: opts = injectReanimatedFlag(opts); => ;
import {parse} from '@babel/parser';
import {transformFromAstSync} from '../../.source/compiler-lint/formal/host/babel-transform.js';
import plugin from '../../.source/compiler-lint/compiler/packages/babel-plugin-react-compiler/src/Babel/BabelPlugin.js';
import {allRules as rulesOfOldPlugin} from '../../.source/compiler-lint/compiler/packages/eslint-plugin-react-compiler/src/rules/ReactCompilerRule.js';
import {
  allRules,
  mapErrorSeverityToESlint,
  recommendedLatestRules,
  recommendedRules,
} from '../../.source/compiler-lint/packages/eslint-plugin-react-hooks/src/shared/ReactCompiler.js';
import runReactCompiler from '../../.source/compiler-lint/packages/eslint-plugin-react-hooks/src/shared/RunReactCompiler.js';
import {getAdditionalEffectHooksFromSettings} from '../../.source/compiler-lint/packages/eslint-plugin-react-hooks/src/shared/Utils.js';
import {check} from '../../src/World.ts';
import './order.ts';
import {makeWalk} from './walk.ts';

/** The rules of eslint-plugin-react-hooks that run React Compiler, and the Babel plugin that they run. */

const read = (text: string, filename: string): any => {
  const ast: any = parse(text, {
    plugins: filename.endsWith('x') ? ['jsx', 'typescript'] : ['jsx'],
    sourceType: 'module',
  });
  return {text, ast: ast.program, getAllComments: () => ast.comments};
};

type File = 'a.js' | 'b.js' | 'c.js';
type Text = 'let a;' | 'let b;';
const LAST = 4;
let calls = 0;
let hasStarted = false;
let isRight = true;
let isKept = true;
/** ESLint runs a rule after the other on a file, and an editor runs all of them after each change. */
export const lintFile = (filename: File, text: Text) => {
  if (calls === LAST || hasStarted) return;
  // The first file is like any other.
  if (calls === 0 && (filename !== 'a.js' || text !== 'let a;')) return;
  calls++;
  // The compiler skips a file without components, so this is about the cache alone.
  const run = () => runReactCompiler({sourceCode: read(text, filename), filename, userOpts: {}});
  const own = run();
  isRight = own.sourceCode === text && own.filename === filename;
  isKept = run() === run();
};
/** The rules get what the compiler says of this text, and never of an older one or of another file. */
export const answersForThisText = () => isRight;
/** The next rule takes what the one before it found. */
export const keepsTheLastFile = () => isKept;

/** Gives the names of the rules that report something, with the line of it. */
const lint = (text: string, filename = 'd.js', options: object = {}, rules: object = allRules) => {
  const reports: Array<any> = [];
  for (const [name, {rule}] of Object.entries<any>(rules)) {
    rule.create({
      filename,
      options: [options],
      sourceCode: read(text, filename),
      report: (own: any) => reports.push({name, ...own}),
    });
  }
  for (const {loc, message} of reports) {
    const place = `${filename}:${loc.start.line}:${loc.start.column + 1}`;
    check(message.includes(place), `says where ${message} is`);
  }
  const found = reports.map(({name, loc}) => `${name} ${loc.start.line}`).join();
  return {found, reports};
};

const broken = (before: string) => `function App({a}) {
  ${before}
  a.n = 1;
  return <p x={useRef(null).current} />;
}`;
const texts: Readonly<
  Record<string, readonly [text: string, found: string, filename?: string, options?: object]>
> = {
  'what is wrong': [broken(''), 'immutability 3,refs 4'],
  'what Flow has found': [broken('// $FlowFixMe[react-rule-hook]'), 'refs 4'],
  'what Flow has found elsewhere': [
    broken('// $FlowFixMe[incompatible-type]'),
    'immutability 3,refs 4',
  ],
  'a rule that is off': [
    broken(''),
    'immutability 3',
    'd.js',
    {environment: {validateRefAccessDuringRender: false}},
  ],
  'what opts out': [broken('"use no memo";'), 'immutability 3,refs 4'],
  'a file without components': ['function make(b) { b.n = useRef(null).current; }', ''],
  'an exported arrow': [
    'export const App = ({a}) => { a.n = 1; return <p />; };',
    'immutability 1',
  ],
  TypeScript: [
    'export default function App({a}: any) { (a as any).n = 1; return <p />; }',
    'immutability 1',
    'd.tsx',
  ],
  'a library that no one can memoize': [
    `import {useReactTable} from '@tanstack/react-table';
    export function App({a}) { const x = useReactTable(a); return <p x={x} />; }`,
    'incompatible-library 2',
  ],
  'what no parser reads': ['function App() {', ''],
};

const walk = makeWalk([
  () => {
    const text = `import {useSharedValue} from 'react-native-reanimated';
      export function App({a}) { const x = useSharedValue(a); x.value = 2; return <p x={x} />; }`;
    const isTaken = (name: string) => {
      const events: Array<string> = [];
      transformFromAstSync(parse(text, {plugins: ['jsx'], sourceType: 'module'}), text, {
        filename: 'e.js',
        plugins: [
          [plugin, {logger: {logEvent: (_: unknown, own: any) => events.push(own.kind)}}],
          [() => ({visitor: {Program: {}}}), {}, name],
        ],
      });
      return events.join() === 'CompileSuccess';
    };
    check(isTaken('react-native-reanimated/plugin'), 'knows a value of Reanimated');
    check(!isTaken('other'), 'knows it only with its plugin');
  },
  ...Object.entries(texts).map(([name, [text, expected, filename, options]]) => () => {
    // ESLint doesn't run a rule on a text that it can't read itself.
    if (name === 'what no parser reads') {
      const sourceCode: any = {...read('function App() {}', 'd.js'), text};
      const {events} = runReactCompiler({sourceCode, filename: 'e.js', userOpts: {}});
      check(events.length === 0, 'says nothing of a text that it can not read');
      return;
    }
    const {found} = lint(text, filename ?? 'd.js', options);
    check(found === expected, `finds ${name}, not ${found}`);
  }),
  () => {
    const text =
      'function App({a, b}) { const x = useMemo(() => [a, b], [a]); return <p x={x} />; }';
    const {found, reports} = lint(text);
    check(found === 'memo-dependencies 1', 'finds a dependency that is missing');
    const fixed = reports[0].suggest[0].fix({
      replaceTextRange: ([start, end]: [number, number], own: string) =>
        text.slice(0, start) + own + text.slice(end),
    });
    check(fixed === text.replace('[a]);', '[a, b]);'), 'suggests the missing one');
    check(lint(fixed ?? '').found === '', 'finds nothing after what it suggests');
  },
  // `eslint-plugin-react-compiler` has a copy of all this.
  ...['what is wrong', 'what Flow has found'].map(name => () => {
    const [text, expected] = texts[name];
    const {found} = lint(text, 'd.js', {}, rulesOfOldPlugin);
    check(found === expected, `finds ${name} in the older plugin, not ${found}`);
  }),
  // The parser of Flow marks `component` and `hook`, which it turns into functions.
  ...['__componentDeclaration', '__hookDeclaration', undefined].map(mark => () => {
    const text = 'function make({a}) { return [a]; }';
    const ast = parse(text);
    if (mark !== undefined) (ast.program.body[0] as any)[mark] = true;
    transformFromAstSync(ast, text, {filename: 'e.js', plugins: [[plugin, {}]]});
    check(ast.program.body.length === (mark === undefined ? 1 : 2), `compiles what has ${mark}`);
  }),
  () => {
    const [text] = texts['what is wrong'];
    const run = (panicThreshold: string) => {
      const ast = parse(text, {plugins: ['jsx'], sourceType: 'module'});
      try {
        transformFromAstSync(ast, text, {filename: 'e.js', plugins: [[plugin, {panicThreshold}]]});
        return ast.program.body.length === 1 ? 'leaves it' : 'changes it';
      } catch (error) {
        return (error as Error).message.includes('This value cannot be modified')
          ? 'stops'
          : 'other';
      }
    };
    check(run('none') === 'leaves it', 'leaves a component that it can not take');
    check(run('all_errors') === 'stops', 'stops the build when the options ask for it');
  },
  () => {
    const names = Object.keys(allRules);
    const latest = Object.keys(recommendedLatestRules);
    check(
      latest.every(name => names.includes(name)) &&
        Object.keys(recommendedRules).every(name => latest.includes(name)),
      'has each preset in the next one',
    );
    const severities = Object.values<any>(allRules).map(own =>
      mapErrorSeverityToESlint(own.severity),
    );
    check(
      severities.every(own => ['error', 'warn', 'off'].includes(String(own))),
      'has a severity of ESLint for each rule',
    );
    const get = (own: unknown) =>
      getAdditionalEffectHooksFromSettings({'react-hooks': {additionalEffectHooks: own}} as any);
    check(get('use(One|Two)')!.test('useTwo'), 'reads the names of more effects');
    check(get(1) === undefined, 'takes a pattern only');
    check(getAdditionalEffectHooksFromSettings({}) === undefined, 'needs no settings');
  },
]);
export const lintTheNext = (_: 1) => {
  if (calls > 0) return;
  hasStarted = true;
  walk.step();
};
/** Each rule reports what is wrong in its place, and nothing else. */
export const reportsWhatIsWrong = () => walk.getProblem() === '';
