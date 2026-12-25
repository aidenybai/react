// @heap 8000
// @mutant eslint-plugin-react-hooks/src/rules/ExhaustiveDeps.js :: declaration.kind === 'const' && => declaration.kind !== 'const' &&
// @mutant eslint-plugin-react-hooks/src/rules/ExhaustiveDeps.js :: isSatisfiedRecursively: false, // True if specified in deps => isSatisfiedRecursively: true,
// @mutant eslint-plugin-react-hooks/src/rules/ExhaustiveDeps.js :: if (name === 'useRef' && id.type === 'Identifier') { => if (id.type === 'Identifier') {
import {parse} from '@babel/parser';
import ExhaustiveDeps from '../../.source/hooks-lint/packages/eslint-plugin-react-hooks/src/rules/ExhaustiveDeps.js';
import {analyze, getChildren, getScope, setParents} from '../../host/eslint-scope.js';
import {check} from '../../src/World.ts';

/** What the component does before its callback. `q` is 'n' or 'o', and `p` has parts of its own. */
const setup = `
  const x = a;
  const {n, ...rest} = p;
  const [s, set] = useState(0);
  const ref = useRef(5);
  const f = useCallback(() => a, [a]);
  let late = 0;
  late = b;
  const one = 1;`;

/** Bodies of the callback. */
const bodies = [
  'return a;',
  'return a + b;',
  'return x;',
  'return n;',
  'return p.n;',
  'return p.n.m;',
  'return p?.n?.m;',
  'return p.n.m + p.n.k;',
  'return p.n.m + (p === null ? 1 : 0);',
  'return p[q].m;',
  'return p.n.get();',
  'return f();',
  'return late;',
  'return ref.current + one;',
  'set(a); return s;',
  'const a = 1; return a + b;',
  'const own = a => a; return own(1);',
  'const own = (y = a) => y; return own();',
  'return [1].map(y => y + a)[0];',
  'const own = {a}; return own.a;',
  'const {m} = p.n; return m;',
  'let y; y = p.n; return y.m;',
  'if (a) { const b = 2; return b; } return b;',
  'for (const y of [p.n]) { return y.k; } return 0;',
  'const own = function later(y) { return y ? later(0) : a; }; return own(1);',
  'return `${a}${typeof b}`;',
] as const;

const names = [
  'a',
  'b',
  'x',
  'n',
  'p',
  'p.n',
  'p.n.m',
  'p.n.k',
  'q',
  'f',
  'late',
  's',
  'set',
  'ref',
];
type Name = number;
/** A place in `names`, from 1, or 0 for none. */
type Slot = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

const makeText = (body: string): string =>
  `function Component({a, b, p, q}) {${setup}\n  return useCallback(() => { ${body} }, [${names.join(
    ', ',
  )}]);\n}`;

const programs = bodies.map(body => {
  const {program} = parse(makeText(body), {ranges: true, plugins: ['estree']});
  setParents(program as any);
  const [component] = program.body as Array<any>;
  const {argument} = component.body.body.at(-1);
  return {
    program: program as any,
    list: argument.arguments[1],
    elements: argument.arguments[1].elements,
  };
});

/** Props that differ in each part alone. */
const makeParts = () => {
  const make = (m: number, k: number) => ({m, k, get: () => m + k});
  const [zero, more, other] = [make(0, 0), make(1, 0), make(0, 1)];
  const all = [
    {n: zero, o: more},
    {n: zero, o: zero},
    {n: more, o: zero},
    {n: other, o: zero},
  ];
  return all.flatMap(p =>
    [0, 1].flatMap(a => [0, 1].flatMap(b => ['n', 'o'].map(q => ({a, b, p, q})))),
  );
};

/** What each body gives and what each dependency is, for each of the props. */
const runs = (() => {
  const functions = new Map<unknown, unknown>();
  const memo = (own: unknown, [a]: ReadonlyArray<unknown>) => {
    if (!functions.has(a)) functions.set(a, own);
    return functions.get(a);
  };
  const ref = {current: 5};
  const set = () => {};
  const text = bodies.map(
    body =>
      `(({a, b, p, q}) => {${setup}\n return {result: (() => { ${body} })(), values: [${names.join()}]}; })`,
  );
  const all = new Function('useState', 'useRef', 'useCallback', `return [${text.join(',\n')}];`)(
    () => [0, set],
    () => ref,
    memo,
  );
  const props = makeParts();
  return all.map((run: any) => props.map(own => run(own)));
})();

/** The bits of a list of names. */
const getBits = (list: ReadonlyArray<Name>): number =>
  list.reduce((bits, name) => bits | (1 << name), 0);

/** For each body the names that differ between two props that make it give something else. */
const changes: ReadonlyArray<ReadonlySet<number>> = runs.map((all: ReadonlyArray<any>) => {
  const found = new Set<number>();
  for (const [index, one] of all.entries()) {
    for (const two of all.slice(0, index)) {
      if (one.result === two.result) continue;
      found.add(getBits([...names.keys()].filter(name => one.values[name] !== two.values[name])));
    }
  }
  return found;
});

/** A callback is stale when it gives something else for props that leave its dependencies the same. */
const isStale = (body: number, deps: ReadonlyArray<Name>): boolean => {
  const listed = getBits(deps);
  return [...changes[body]].some(changed => (changed & listed) === 0);
};

const visitCalls = (node: any, found: (call: any) => void): void => {
  if (node.type === 'CallExpression') found(node);
  for (const child of getChildren(node)) visitCalls(child, found);
};

/** Does what ESLint does with the rule. Gives the problems with the last hook of the component. */
const lint = (body: number, deps: ReadonlyArray<Name>): Array<any> => {
  const {program, list, elements} = programs[body];
  list.elements = deps.map(name => elements[name]);
  const scopeManager = analyze(program);
  const problems: Array<any> = [];
  const visitor: any = (ExhaustiveDeps as any).create({
    options: [],
    settings: {},
    report: (problem: any) => problems.push(problem),
    sourceCode: {
      scopeManager,
      getText: (node: any) => node.name,
      getScope: (node: any) => getScope(scopeManager, node),
    },
  });
  visitCalls(program, visitor.CallExpression);
  list.elements = elements;
  return problems;
};

/**
 * With dependencies that the rule has nothing to say about, a callback is never stale. When it has, the
 * dependencies that it suggests are enough, and it has nothing to say about those.
 */
export const callbackIsNotStale = (
  tens: 0 | 1 | 2,
  ones: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9,
  first: Slot,
  second: 0 | 1 | 2 | 5 | 6,
) => {
  const body = tens * 10 + ones;
  if (body >= bodies.length || second > first) return;
  const deps = [first, second].filter(own => own > 0).map(own => own - 1);
  const problems = lint(body, deps);
  check(problems.length > 0 || !isStale(body, deps), 'misses a callback that would be stale');
  for (const {suggest} of problems) {
    for (const {fix} of suggest ?? []) {
      const text: string = fix({replaceText: (_: unknown, own: string) => own});
      const next = text
        .slice(1, -1)
        .split(', ')
        .filter(own => own !== '')
        .map(own => names.indexOf(own.replaceAll('?', '')));
      check(!next.includes(-1), `knows the dependencies in ${text}`);
      check(!isStale(body, next), `suggests enough with ${text}`);
      check(lint(body, next).length === 0, `takes its own suggestion ${text}`);
    }
  }
};
