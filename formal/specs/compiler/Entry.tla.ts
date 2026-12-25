// @heap 7500
// @timeout 900
// @mutant babel-plugin-react-compiler/src/Entrypoint/Program.js :: programContext.opts.compilationMode === 'annotation' && => programContext.opts.compilationMode !== 'annotation' &&
// @mutant babel-plugin-react-compiler/src/Entrypoint/Program.js :: programContext.opts.ignoreUseNoForget === false && => programContext.opts.ignoreUseNoForget !== false &&
// @mutant babel-plugin-react-compiler/src/Entrypoint/Suppression.js :: suppressionRange.enableComment.end < fnNode.end => suppressionRange.enableComment.end > fnNode.end
// @mutant babel-plugin-react-compiler/src/Entrypoint/Program.js :: programContext.removeMemoCacheImport(); => ;
import {compile} from '../../src/compiler-program.ts';
import {check} from '../../src/World.ts';
import './order.ts';
import {makeWalk} from './walk.ts';

/** Which functions of a module the compiler changes, for its options, directives and comments. */

const component = (name: string, first = '') =>
  `function ${name}({a}) { ${first} return <p a={a} />; }`;
const rules = {environment: {validateExhaustiveMemoizationDependencies: false}};

interface Case {
  readonly text: string;
  readonly options?: object;
  /** The names of the functions that change. */
  readonly changed: ReadonlyArray<string>;
  /** Why the compiler leaves another function as it is, for each that it says it for. */
  readonly skipped?: ReadonlyArray<string>;
}

const suppressed =
  'React Compiler has skipped optimizing this component because one or more React ESLint rules were disabled';
const flow =
  'React Compiler has skipped optimizing this component because one or more React rule violations were reported by Flow';

const cases: Readonly<Record<string, Case>> = {
  annotations: {
    text: `${component('A')} ${component(
      'B',
      "'use memo';",
    )} function c(a) { 'use forget'; return [a]; }`,
    options: {compilationMode: 'annotation'},
    changed: ['B', 'c'],
  },
  'opting out': {
    text: `${component('A', "'use no memo';")} ${component('B', "'use no forget';")} ${component(
      'C',
    )}`,
    changed: ['C'],
    skipped: [
      "Skipped due to 'use no memo' directive.",
      "Skipped due to 'use no forget' directive.",
    ],
  },
  'comments that turn a rule off': {
    text: `
      // eslint-disable-next-line react-hooks/exhaustive-deps
      ${component('A')}
      function B({a}) {
        // eslint-disable-next-line react-hooks/rules-of-hooks
        return <p a={a} />;
      }
      function C({a}) {
        // eslint-disable-next-line no-console
        return <p a={a} />;
      }`,
    options: rules,
    changed: ['A', 'C'],
    skipped: [suppressed],
  },
  // The cache of `B` was asked for, and nothing uses it.
  'a function that keeps nothing': {
    text: `function a(a) { return a; } ${component('B', "'use no memo';")}`,
    options: {compilationMode: 'all'},
    changed: [],
    skipped: ["Skipped due to 'use no memo' directive."],
  },
  'components and hooks': {
    text: `
      ${component('A')}
      function useB(a) { const x = [a]; useOwn(x); return x; }
      function useNoHook(a) { return [a]; }
      function helper(a) { return [a]; }
      const C = memo(({a}) => <p a={a} />);
      const D = (a, b) => <p a={a} b={b} />;
      const E = ({a}) => <p a={a} />;
      class F { render({a}) { return <p a={a} />; } }`,
    changed: ['A', 'useB', 'C', 'E'],
  },
  'all functions at the top': {
    text: `function a(a) { const b = c => [c]; return [b(a)]; } const D = a => [a];`,
    options: {compilationMode: 'all'},
    changed: ['a', 'D'],
  },
  'opting out in other words': {
    text: `${component('A', "'use no memo';")} ${component('B', "'leave this';")}`,
    options: {customOptOutDirectives: ['leave this']},
    changed: ['A'],
    skipped: ["Skipped due to 'leave this' directive."],
  },
  'a module that opts out': {text: `'use no memo'; ${component('A')}`, changed: []},
  'a comment for Flow': {
    text: `function A({a}) {
        // $FlowFixMe[react-rule-hook]
        return <p a={a} />;
      } ${component('B')}`,
    changed: ['B'],
    skipped: [flow],
  },
  'a module that went through the compiler': {
    text: `import {c as _c} from 'react/compiler-runtime'; ${component('A')}`,
    changed: [],
  },
  'a folder that it leaves out': {
    text: component('A'),
    options: {sources: ['other']},
    changed: [],
  },
  'an import that it leaves out': {
    text: `import {x} from 'legacy'; ${component('A')}`,
    options: {environment: {validateBlocklistedImports: ['legacy']}},
    changed: [],
    skipped: ['Bailing out due to blocklisted import'],
  },
  linting: {text: component('A'), options: {outputMode: 'lint'}, changed: []},
};

/** The functions at the top of a module with a memo cache. */
const getChanged = (program: any): Array<string> =>
  program.body
    .filter((node: any) => JSON.stringify(node).includes('"name":"$"'))
    .map((node: any) => (node.id ?? node.declarations[0].id).name);

const walk = makeWalk(
  Object.entries(cases).map(([name, {text, options, changed, skipped = []}]) => () => {
    const own = compile(text, options);
    check(getChanged(own.program).join() === changed.join(), `changes the right ones for ${name}`);
    check(own.skipped.join() === skipped.join(), `says what it leaves for ${name}`);
    const hasImport = own.program.body[0].source?.value === 'react/compiler-runtime';
    check(
      hasImport === (changed.length > 0 || text.includes('compiler-runtime')),
      `imports the cache exactly when it needs it for ${name}`,
    );
  }),
);
export const compileTheNext = (_: 1) => walk.step();
/** Functions change when the options say it, and no directive or comment is against it. */
export const changesTheRightFunctions = () => walk.getProblem() === '';
